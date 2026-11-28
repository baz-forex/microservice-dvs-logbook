#!/usr/bin/env bash

set -Eeuo pipefail

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TARGET_NPMRC="${PROJECT_ROOT}/.npmrc"

# Valores corporativos por defecto. Se pueden sobreescribir para otro entorno.
AWS_PROFILE_NAME="${AWS_PROFILE:-APP_COINPRO_QA}"
AWS_REGION_NAME="${AWS_REGION:-us-east-1}"
CODEARTIFACT_DOMAIN_NAME="${CODEARTIFACT_DOMAIN:-coinpro}"
CODEARTIFACT_OWNER_ID="${CODEARTIFACT_OWNER:-859824403072}"
CODEARTIFACT_REPOSITORY_NAME="${CODEARTIFACT_REPOSITORY:-coinpro-repository}"
TOKEN_DURATION_SECONDS="${CODEARTIFACT_TOKEN_DURATION:-43200}"

require_command() {
  if ! command -v "$1" >/dev/null 2>&1; then
    echo "Error: no se encontro el comando requerido: $1" >&2
    exit 1
  fi
}

require_command aws
require_command node

EXPECTED_NODE_VERSION="$(
  node -p 'require(process.argv[1]).engines?.node || ""' \
    "${PROJECT_ROOT}/package.json"
)"

if [[ "${EXPECTED_NODE_VERSION}" != "26.12.1" ]]; then
  echo "Error: package.json debe declarar Node.js 26.12.1." >&2
  exit 1
fi

CURRENT_NODE_VERSION="$(node --version)"
if [[ "${CURRENT_NODE_VERSION}" != "v${EXPECTED_NODE_VERSION}" ]]; then
  echo "Error: el proyecto requiere Node.js v${EXPECTED_NODE_VERSION}; se encontro ${CURRENT_NODE_VERSION}." >&2
  exit 1
fi

EXPECTED_PACKAGE_MANAGER="$(
  node -p 'require(process.argv[1]).packageManager || ""' \
    "${PROJECT_ROOT}/package.json"
)"

if [[ "${EXPECTED_PACKAGE_MANAGER}" != pnpm@* ]]; then
  echo "Error: package.json debe declarar packageManager como pnpm@<version>." >&2
  exit 1
fi

EXPECTED_PNPM_VERSION="${EXPECTED_PACKAGE_MANAGER#pnpm@}"

if command -v corepack >/dev/null 2>&1; then
  PACKAGE_MANAGER=(corepack pnpm)
elif command -v pnpm >/dev/null 2>&1; then
  PACKAGE_MANAGER=(pnpm)
else
  echo "Error: no se encontro pnpm ni Corepack." >&2
  echo "Instala o habilita pnpm ${EXPECTED_PNPM_VERSION} y vuelve a intentar." >&2
  exit 1
fi

CURRENT_PNPM_VERSION="$("${PACKAGE_MANAGER[@]}" --version)"
if [[ "${CURRENT_PNPM_VERSION}" != "${EXPECTED_PNPM_VERSION}" ]]; then
  echo "Error: el proyecto requiere pnpm ${EXPECTED_PNPM_VERSION}; se encontro ${CURRENT_PNPM_VERSION}." >&2
  exit 1
fi

BACKUP_NPMRC="$(mktemp "${TMPDIR:-/tmp}/coinpro-project-npmrc.XXXXXX")"
NPMRC_EXISTED=false
CLEANED_UP=false

if [[ -f "${TARGET_NPMRC}" ]]; then
  cp -p "${TARGET_NPMRC}" "${BACKUP_NPMRC}"
  NPMRC_EXISTED=true
fi

cleanup() {
  if [[ "${CLEANED_UP}" == true ]]; then
    return
  fi

  if [[ "${NPMRC_EXISTED}" == true ]]; then
    cp -p "${BACKUP_NPMRC}" "${TARGET_NPMRC}"
  else
    rm -f "${TARGET_NPMRC}"
  fi

  rm -f "${BACKUP_NPMRC}"
  unset CODEARTIFACT_AUTH_TOKEN
  CLEANED_UP=true
}

trap cleanup EXIT
trap 'exit 130' INT TERM

echo "Consultando el endpoint npm de CodeArtifact..."
REGISTRY_URL="$(
  aws codeartifact get-repository-endpoint \
    --domain "${CODEARTIFACT_DOMAIN_NAME}" \
    --domain-owner "${CODEARTIFACT_OWNER_ID}" \
    --repository "${CODEARTIFACT_REPOSITORY_NAME}" \
    --format npm \
    --profile "${AWS_PROFILE_NAME}" \
    --region "${AWS_REGION_NAME}" \
    --query repositoryEndpoint \
    --output text
)"

if [[ "${REGISTRY_URL}" != https://* || "${REGISTRY_URL}" == "None" ]]; then
  echo "Error: AWS no devolvio un endpoint npm valido para CodeArtifact." >&2
  exit 1
fi

REGISTRY_URL="${REGISTRY_URL%/}/"
REGISTRY_PATH="${REGISTRY_URL#https://}"
AUTH_KEY="//${REGISTRY_PATH}:_authToken"

echo "Obteniendo token de CodeArtifact con el perfil ${AWS_PROFILE_NAME}..."
CODEARTIFACT_AUTH_TOKEN="$(
  aws codeartifact get-authorization-token \
    --domain "${CODEARTIFACT_DOMAIN_NAME}" \
    --domain-owner "${CODEARTIFACT_OWNER_ID}" \
    --profile "${AWS_PROFILE_NAME}" \
    --region "${AWS_REGION_NAME}" \
    --duration-seconds "${TOKEN_DURATION_SECONDS}" \
    --query authorizationToken \
    --output text
)"

if [[ -z "${CODEARTIFACT_AUTH_TOKEN}" || "${CODEARTIFACT_AUTH_TOKEN}" == "None" ]]; then
  echo "Error: AWS no devolvio un token de CodeArtifact." >&2
  exit 1
fi

printf 'registry=%s\n%s=%s\nalways-auth=true\n' \
  "${REGISTRY_URL}" \
  "${AUTH_KEY}" \
  "${CODEARTIFACT_AUTH_TOKEN}" > "${TARGET_NPMRC}"
chmod 600 "${TARGET_NPMRC}"

cd "${PROJECT_ROOT}"
if [[ "$#" -eq 0 ]]; then
  echo "Instalando dependencias y sincronizando pnpm-lock.yaml..."
  "${PACKAGE_MANAGER[@]}" install --no-frozen-lockfile
else
  echo "Ejecutando: pnpm $*"
  "${PACKAGE_MANAGER[@]}" "$@"
fi

cleanup
trap - EXIT
echo "Dependencias procesadas. La configuracion temporal de CodeArtifact fue eliminada."

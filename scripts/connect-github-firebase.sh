#!/usr/bin/env bash
# Run once in Google Cloud Shell as a project administrator, not in GitHub Actions.
set -euo pipefail
project_id=codingnaktablog
pool_id=codingnakta-github
provider_id=github
service_account="github-deploy@${project_id}.iam.gserviceaccount.com"
repository_id=1482910292
repository_owner_id=243445847

command -v gcloud >/dev/null || { echo 'Run this script in Google Cloud Shell.' >&2; exit 1; }
project_number=$(gcloud projects describe "$project_id" --format='value(projectNumber)')
[[ "$project_number" =~ ^[0-9]+$ ]] || { echo 'Cannot determine project number.' >&2; exit 1; }
gcloud services enable iam.googleapis.com iamcredentials.googleapis.com sts.googleapis.com \
  cloudresourcemanager.googleapis.com firebase.googleapis.com firebasehosting.googleapis.com \
  firebaserules.googleapis.com cloudfunctions.googleapis.com run.googleapis.com \
  cloudbuild.googleapis.com artifactregistry.googleapis.com --project="$project_id" --quiet

if ! gcloud iam service-accounts describe "$service_account" --project="$project_id" >/dev/null 2>&1; then
  gcloud iam service-accounts create github-deploy --display-name='GitHub blog deployment' --project="$project_id" --quiet
fi
if ! gcloud iam workload-identity-pools describe "$pool_id" --location=global --project="$project_id" >/dev/null 2>&1; then
  gcloud iam workload-identity-pools create "$pool_id" --location=global --display-name='CodingNakta GitHub' --project="$project_id" --quiet
fi
attribute_mapping='google.subject=assertion.sub,attribute.repository_id=assertion.repository_id,attribute.repository_owner_id=assertion.repository_owner_id'
attribute_condition="assertion.repository_id == '${repository_id}' && assertion.repository_owner_id == '${repository_owner_id}' && assertion.ref == 'refs/heads/main'"
if gcloud iam workload-identity-pools providers describe "$provider_id" --workload-identity-pool="$pool_id" --location=global --project="$project_id" >/dev/null 2>&1; then
  gcloud iam workload-identity-pools providers update-oidc "$provider_id" \
    --workload-identity-pool="$pool_id" --location=global --project="$project_id" \
    --issuer-uri=https://token.actions.githubusercontent.com \
    --attribute-mapping="$attribute_mapping" --attribute-condition="$attribute_condition" --quiet
else
  gcloud iam workload-identity-pools providers create-oidc "$provider_id" \
    --workload-identity-pool="$pool_id" --location=global --project="$project_id" \
    --issuer-uri=https://token.actions.githubusercontent.com \
    --attribute-mapping="$attribute_mapping" --attribute-condition="$attribute_condition" --quiet
fi

gcloud iam service-accounts add-iam-policy-binding "$service_account" \
  --project="$project_id" --role=roles/iam.workloadIdentityUser \
  --member="principalSet://iam.googleapis.com/projects/${project_number}/locations/global/workloadIdentityPools/${pool_id}/attribute.repository_id/${repository_id}" --quiet

# Project-scoped deployment roles; no project Owner or Editor role and no stored private key.
for role in roles/firebase.viewer roles/firebasehosting.admin roles/firebaserules.admin \
  roles/cloudfunctions.admin roles/run.admin roles/cloudbuild.builds.editor \
  roles/artifactregistry.admin roles/serviceusage.serviceUsageConsumer; do
  gcloud projects add-iam-policy-binding "$project_id" \
    --member="serviceAccount:${service_account}" --role="$role" --condition=None --quiet >/dev/null
done
# Firebase checks App Engine default SA; second-generation Functions use the Compute SA.
for runtime_account in "${project_id}@appspot.gserviceaccount.com" "${project_number}-compute@developer.gserviceaccount.com"; do
  if gcloud iam service-accounts describe "$runtime_account" --project="$project_id" >/dev/null 2>&1; then
    gcloud iam service-accounts add-iam-policy-binding "$runtime_account" \
      --project="$project_id" --member="serviceAccount:${service_account}" \
      --role=roles/iam.serviceAccountUser --quiet >/dev/null
  fi
done
printf '\nConnection resources configured. Add this GitHub repository Actions variable:\nGCP_PROJECT_NUMBER=%s\n' "$project_number"
printf 'https://github.com/codingnakta/codingnaktablog/settings/variables/actions\n'

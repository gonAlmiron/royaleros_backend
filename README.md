# Royaleros Backend

Serverless REST API for the Royaleros mobile and web apps.

## Stack

- **Runtime:** Node.js 20 + TypeScript
- **Compute:** AWS Lambda (single monolithic function)
- **API:** AWS API Gateway HTTP API v2
- **Database:** DynamoDB (5 tables, PAY_PER_REQUEST)
- **Storage:** S3 (image uploads via presigned PUT URLs)
- **Auth:** JWT HS256 + bcrypt password hashing
- **Build:** esbuild → single `dist/index.js` bundle

## API endpoints

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/health` | — | Health check |
| POST | `/auth/signup` | — | Register new user |
| POST | `/auth/login` | — | Sign in, returns JWT |
| GET | `/profiles` | — | List profiles (`?location=` `?search=`) |
| GET | `/profiles/:username/view` | — | Profile with follower/post counts |
| POST | `/profiles` | ✅ | Update own profile |
| POST | `/profiles/:username/follow` | ✅ | Follow a user |
| DELETE | `/profiles/:username/follow` | ✅ | Unfollow a user |
| GET | `/posts` | — | Feed (latest 100 posts) |
| GET | `/posts/:username` | — | Posts by user |
| POST | `/posts` | ✅ | Create post |
| POST | `/posts/upload` | ✅ | Get presigned S3 upload URL |
| GET | `/events` | — | List events (`?type=` `?city=`) |
| GET | `/events/:id` | — | Single event |
| POST | `/events` | ✅ | Create event |
| POST | `/events/:id/attend` | ✅ | RSVP to event |
| DELETE | `/events/:id/attend` | ✅ | Cancel RSVP |
| GET | `/listings` | — | List listings (filters: category, city, province, seller) |
| GET | `/listings/:id` | — | Single listing |
| POST | `/listings` | ✅ | Create listing |
| PATCH | `/listings/:id/sold` | ✅ | Mark listing as sold |
| DELETE | `/listings/:id` | ✅ | Delete listing |

---

## Local development

```bash
npm install
npm run typecheck   # TypeScript check
npm run build       # bundle → dist/index.js
```

> There is no local server — invoke the Lambda locally with [AWS SAM](https://aws.amazon.com/serverless/sam/) or deploy to dev and test against API Gateway.

---

## GitHub Actions secrets

Go to **Settings → Secrets and variables → Actions → New repository secret**.

### Deploy secrets

| Secret | Description | Where to get it |
|---|---|---|
| `AWS_ACCESS_KEY_ID` | IAM access key for Lambda + deployment | AWS Console → IAM → Users → Security credentials |
| `AWS_SECRET_ACCESS_KEY` | IAM secret key | Same — shown once on creation |
| `AWS_REGION` | AWS region (e.g. `us-east-1`) | Where you ran `terraform apply` |
| `LAMBDA_FUNCTION_NAME` | Lambda function name | `terraform output lambda_function_name` |

### Runtime secrets (Lambda env vars updated on every deploy)

| Secret | Description | Where to get it |
|---|---|---|
| `JWT_SECRET` | Random string for signing JWTs (min 32 chars) | Generate: `openssl rand -hex 32` |
| `TABLE_USERS` | DynamoDB table name | `terraform output -json table_names \| jq -r .users` |
| `TABLE_POSTS` | DynamoDB table name | `terraform output -json table_names \| jq -r .posts` |
| `TABLE_EVENTS` | DynamoDB table name | `terraform output -json table_names \| jq -r .events` |
| `TABLE_FOLLOWS` | DynamoDB table name | `terraform output -json table_names \| jq -r .follows` |
| `TABLE_ATTENDEES` | DynamoDB table name | `terraform output -json table_names \| jq -r .attendees` |
| `TABLE_LISTINGS` | DynamoDB table name | `terraform output -json table_names \| jq -r .listings` |
| `UPLOADS_BUCKET` | S3 bucket for image uploads | `terraform output uploads_bucket_name` |
| `UPLOADS_CDN_URL` | Base URL for serving uploaded files | CloudFront domain of uploads bucket (or S3 regional domain) |

> **IAM permissions needed** for `AWS_ACCESS_KEY_ID`:
> - `lambda:UpdateFunctionCode`
> - `lambda:UpdateFunctionConfiguration`
> - `lambda:WaitFunctionUpdated`

---

## Infrastructure (Terraform)

```bash
cd terraform
terraform init
terraform apply \
  -var="jwt_secret=$(openssl rand -hex 32)"
```

After `apply`:
```bash
terraform output api_url   # → set as API_BASE_URL in mobile + web apps
```

---

## Deployment

### First time (infrastructure + code)

```bash
# 1. Provision AWS resources
cd terraform && terraform apply -var="jwt_secret=YOUR_SECRET"

# 2. Build and zip
cd .. && npm run build
zip -j dist/function.zip dist/index.js

# 3. Deploy to Lambda
aws lambda update-function-code \
  --function-name $(cd terraform && terraform output -raw lambda_function_name) \
  --zip-file fileb://dist/function.zip
```

### Subsequent deploys

Push to `main` — the GitHub Actions workflow handles build → zip → Lambda update automatically.

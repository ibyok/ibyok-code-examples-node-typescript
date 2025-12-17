# IBYOK Node.js/TypeScript Code Examples

Official Node.js/TypeScript examples for the [IBYOK External API](https://ibyok.com) - securely retrieve and manage your LLM API keys programmatically.

## Overview

IBYOK (Bring Your Own Key) provides a secure way to store, manage, and retrieve your API keys for 61+ LLM providers. This repository contains:

- **TypeScript Client**: A fully typed wrapper for the IBYOK External API
- **Examples**: Ready-to-run scripts demonstrating all API features
- **Provider Integrations**: Examples for OpenAI, Anthropic, Gemini, and more

## Quick Start

### Run Everything with Docker Compose

The fastest way to see IBYOK in action:

```bash
# 1. Clone and configure
git clone https://github.com/ibyok/ibyok-code-examples-node-typescript.git
cd ibyok-code-examples-node-typescript
cp .env.example .env
# Edit .env with your IBYOK access token and key IDs

# 2. Run the complete demo
docker compose up --build
```

This single command will:
- Validate your environment and API connectivity
- Check your usage quota
- Retrieve and validate all configured API keys
- Test each provider integration (OpenAI, Anthropic, Gemini)
- Show whether each key is in mock or live mode

### Manual Installation

```bash
npm install

# Provider SDKs are optional dependencies
npm install openai           # OpenAI
npm install @anthropic-ai/sdk # Anthropic
npm install @google/generative-ai  # Gemini
```

### Set Up Environment

```bash
cp .env.example .env
# Edit .env with your IBYOK access token and key IDs
```

### Run Examples

```bash
# Run complete demo
npm run demo

# Or run individual examples
npm run validate-env
npm run openai
```

## Installation

### From Source

```bash
git clone https://github.com/ibyok/ibyok-code-examples-node-typescript.git
cd ibyok-code-examples-node-typescript
npm install
```

### With Docker

```bash
# Build the image
docker build -t ibyok-examples .

# Run any example
docker run --env-file .env ibyok-examples npx tsx examples/00-validate-env.ts
```

## Configuration

Set these environment variables:

```bash
# Required
IBYOK_ACCESS_TOKEN=your_access_token

# Optional: Override API URL (default: https://api.ibyok.com)
IBYOK_API=https://api.ibyok.com

# Optional: Specify which environment to use when retrieving keys
# Valid values: development, staging, production (or short: dev, stage, prod)
IBYOK_ENV=development

# Key IDs for examples
OPENAI_KEY_ID=key_your_openai_id
ANTHROPIC_KEY_ID=key_your_anthropic_id
GEMINI_KEY_ID=key_your_gemini_id
```

## Project Structure

```
ibyok-code-examples-node-typescript/
├── src/                        # TypeScript client library
│   ├── index.ts                # Package exports
│   ├── client.ts               # IBYOK API client
│   ├── errors.ts               # Error handling (401/403/404/429)
│   └── types.ts                # Typed response models
│
├── examples/                   # Runnable examples
│   ├── run-all.ts              # Complete demo (runs all examples)
│   ├── 00-validate-env.ts      # Environment validation
│   ├── 01-validate-key.ts      # POST /external/keys/validate
│   ├── 02-key-info.ts          # GET /external/keys/:id/info
│   ├── 03-get-key-value.ts     # GET /external/keys/:id/value
│   ├── 04-modeinfo-guard.ts    # Mock vs live mode handling
│   ├── 05-usage-summary.ts     # GET /external/usage
│   ├── 10-openai-example.ts    # OpenAI SDK integration
│   ├── 11-anthropic-example.ts # Anthropic SDK integration
│   └── 12-gemini-example.ts    # Gemini SDK integration
│
├── package.json
├── tsconfig.json
├── Dockerfile
└── docker-compose.yml
```

## API Reference

### Client Usage

```typescript
import { IBYOKClient } from "./src/index.js";

// Initialize (reads IBYOK_ACCESS_TOKEN from environment)
const client = new IBYOKClient();

// Or provide explicitly
const client = new IBYOKClient({
  accessToken: "your_token",
  baseUrl: "https://api.ibyok.com"
});
```

### Endpoints

| Method | Endpoint | Description | Quota |
|--------|----------|-------------|-------|
| `getKeyValue(keyId, env)` | `GET /external/keys/:id/value` | Get decrypted key | Counts |
| `getKeyInfo(keyId, env)` | `GET /external/keys/:id/info` | Get key metadata | Free |
| `validateKey(keyId, env)` | `POST /external/keys/validate` | Check key exists | Free |
| `getUsage()` | `GET /external/usage` | Get quota usage | Free |

The optional `env` parameter accepts both full names and short forms:
- `"development"` or `"dev"`
- `"staging"` or `"stage"`
- `"production"` or `"prod"`

### Example: Retrieve a Key

```typescript
import { IBYOKClient } from "./src/index.js";

const client = new IBYOKClient();

// Check key info first (free, doesn't use quota)
const info = await client.getKeyInfo("key_abc123");
console.log(`Key: ${info.name}, Type: ${info.llmType}`);

// Get the actual value (counts against quota)
const key = await client.getKeyValue("key_abc123");
console.log(`Value: ${key.value.slice(0, 10)}...`);

// Get key for a specific environment
const devKey = await client.getKeyValue("key_abc123", "development");
const stagingKey = await client.getKeyValue("key_abc123", "staging");
const prodKey = await client.getKeyValue("key_abc123", "production");
```

### Mode Handling

Keys can be in **mock** or **live** mode. Always check before use:

```typescript
import { IBYOKClient, isMock } from "./src/index.js";
import OpenAI from "openai";

const client = new IBYOKClient();
const key = await client.getKeyValue("key_abc123");

if (isMock(key.modeInfo)) {
  console.log("Warning: This is a mock key for testing");
} else {
  // Safe to use with real API
  const openai = new OpenAI({ apiKey: key.value });
}
```

Mode sources (in priority order):
1. `guardrail_override` - Server-enforced setting
2. `key_override` - Per-key dashboard setting
3. `tenant_setting` - Environment default

### Error Handling

```typescript
import {
  IBYOKClient,
  IBYOKError,
  AuthenticationError,  // 401
  ForbiddenError,       // 403
  NotFoundError,        // 404
  RateLimitError,       // 429
  ServerError,          // 500
} from "./src/index.js";

try {
  const client = new IBYOKClient();
  const key = await client.getKeyValue("key_abc123");
} catch (error) {
  if (error instanceof AuthenticationError) {
    console.log("Invalid or expired access token");
  } else if (error instanceof NotFoundError) {
    console.log("Key does not exist");
  } else if (error instanceof RateLimitError) {
    console.log("Monthly quota exceeded - upgrade your plan");
  } else if (error instanceof IBYOKError) {
    console.log(`API error: ${error.message}`);
  }
}
```

## Examples

### Basic Examples (00-05)

| Example | Description |
|---------|-------------|
| [00-validate-env.ts](examples/00-validate-env.ts) | Validate environment and test connectivity |
| [01-validate-key.ts](examples/01-validate-key.ts) | Check if a key exists and verify ownership |
| [02-key-info.ts](examples/02-key-info.ts) | Get key metadata (free, no quota) |
| [03-get-key-value.ts](examples/03-get-key-value.ts) | Retrieve decrypted key value |
| [04-modeinfo-guard.ts](examples/04-modeinfo-guard.ts) | Handle mock vs live mode properly |
| [05-usage-summary.ts](examples/05-usage-summary.ts) | Check monthly quota and usage |

### Provider Examples (10-12)

| Example | Provider | SDK |
|---------|----------|-----|
| [10-openai-example.ts](examples/10-openai-example.ts) | OpenAI | `openai` |
| [11-anthropic-example.ts](examples/11-anthropic-example.ts) | Anthropic | `@anthropic-ai/sdk` |
| [12-gemini-example.ts](examples/12-gemini-example.ts) | Google Gemini | `@google/generative-ai` |

## Supported Providers

IBYOK supports 61+ providers.

**Featured providers** with dedicated examples:
- OpenAI - GPT-4, DALL-E, Whisper
- Anthropic - Claude family
- Google Gemini - Gemini Pro/Flash

**Other categories:**
- Cloud: AWS Bedrock, Azure OpenAI, Vertex AI
- LLM: Cohere, Mistral, Together AI, Replicate
- Speech: ElevenLabs, AssemblyAI, Deepgram
- Image: Stability AI, Midjourney, DALL-E
- Vector: Pinecone, Weaviate, Chroma

## Best Practices

### 1. Check Mode Before Using Keys

```typescript
const info = await client.getKeyInfo(keyId);  // Free
if (isMock(info.modeInfo)) {
  throw new Error("Cannot use mock key in production");
}
const key = await client.getKeyValue(keyId);  // Costs quota
```

### 2. Use Info Endpoint When Possible

The `/info` endpoint is free and doesn't count against quota. Use it for:
- Checking if a key exists
- Getting metadata (last used, created, mode)
- Validating before expensive operations

### 3. Handle Errors Gracefully

```typescript
try {
  const key = await client.getKeyValue(keyId);
} catch (error) {
  if (error instanceof RateLimitError) {
    // Fall back to cached key or notify user
  }
}
```

### 4. Secure Your Tokens

```typescript
// Good: Environment variable
const client = new IBYOKClient();  // Reads from IBYOK_ACCESS_TOKEN

// Bad: Hardcoded
const client = new IBYOKClient({ accessToken: "sk-..." });  // Don't do this
```

## Running with Docker

### Complete Demo (Recommended)

Run everything with a single command:

```bash
docker compose up --build

# Run with a specific environment
IBYOK_ENV=development docker compose up --build
IBYOK_ENV=staging docker compose up --build
IBYOK_ENV=production docker compose up --build

# After code changes, force a full rebuild
docker compose build --no-cache && docker compose up
```

This runs `examples/run-all.ts` which:
1. Validates environment configuration
2. Tests API connectivity and shows usage quota
3. Retrieves all configured API keys
4. Tests each provider integration
5. Displays a summary showing what works

**Example output:**
```
============================================================
 IBYOK Node.js/TypeScript Examples - Complete Demo
============================================================

============================================================
 1. Environment Validation
============================================================
[OK] IBYOK_ACCESS_TOKEN is set (ibyok_t_...4x7z)
[INFO] API URL: https://api.ibyok.com

Configured provider keys:
[OK] OpenAI: key_abc123
[OK] Anthropic: key_def456
[WARN] Gemini: Not configured (GEMINI_KEY_ID)

============================================================
 2. API Connectivity & Usage
============================================================
[OK] Connected to IBYOK API

    Account Tier:  pro
    API Calls:     45/10000
    Remaining:     9955

============================================================
 3. Key Retrieval
============================================================

--- OpenAI Key ---
Key ID:    key_abc123
Mode:      live (source: tenant_setting)
[OK] Key is in LIVE mode - ready for use

--- Anthropic Key ---
Key ID:    key_def456
Mode:      mock (source: key_override)
[WARN] Key is in MOCK mode - value is not real

============================================================
 Summary
============================================================
 DEMO COMPLETED SUCCESSFULLY
============================================================
```

### Running Individual Examples

```bash
# Build first, then run specific examples
docker compose build --no-cache

docker compose run --rm validate-env
docker compose run --rm usage
docker compose run --rm openai

# Or run directly
docker run --env-file .env ibyok-examples npx tsx examples/00-validate-env.ts
```

### Available Services

| Service | Description |
|---------|-------------|
| `demo` | **Run all examples** (default with `docker compose up --build`) |
| `validate-env` | Validate environment setup |
| `validate-key` | Validate a key exists |
| `key-info` | Get key metadata (free) |
| `key-value` | Get decrypted key value |
| `mode-guard` | Mock/live mode handling |
| `usage` | Check monthly quota |
| `openai` | OpenAI integration |
| `anthropic` | Anthropic integration |
| `gemini` | Gemini integration |

## Getting Help

- [IBYOK Documentation](https://ibyok.com/docs)
- [API Reference](https://ibyok.com/docs/api)
- [GitHub Discussions](https://github.com/ibyok/ibyok-code-examples-node-typescript/discussions)
- [Issue Tracker](https://github.com/ibyok/ibyok-code-examples-node-typescript/issues)

## License

MIT License - see [LICENSE](LICENSE) for details.

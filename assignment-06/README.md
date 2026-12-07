# Assignment 06 — AI Shopping Advisor and Market Comparison Agent

One LangChain agent over a fictional electronics catalogue, plus Tavily for
external price research. Store facts come from custom tools; the web is only
used for comparisons.

## Setup

```bash
npm install
cp .env.example .env   # set GEMINI_API_KEY and TAVILY_API_KEY
npm start              # http://localhost:3006
npm test
```

| Variable | Default |
| --- | --- |
| `GEMINI_API_KEY` | required |
| `TAVILY_API_KEY` | required |
| `GEMINI_MODEL` | `gemini-2.5-flash` |
| `PORT` | `3006` |
| `TEMPERATURE` | `0` |
| `TAVILY_MAX_RESULTS` | `5` |

## API

`POST /shopping/chat`

```json
{ "prompt": "Recommend an available 16GB laptop within INR 60,000." }
```

`200` returns `{ "response": "..." }`. `400` for a blank/non-string prompt or
malformed JSON, `502` for upstream failure.

## Tools

| Tool | Schema | Notes |
| --- | --- | --- |
| `search_product` | `{ productName }` | exact/partial name match, price, RAM, stock |
| `filter_products` | `{ category, maxPrice?, minRamGB? }` | maxPrice inclusive; out-of-stock items included with stock shown |
| `check_stock` | `{ productName }` | availability + units |
| `calculate_bundle` (bonus) | `{ items[{productName, quantity?}], budget? }` | JS multiplication and budget comparison |
| Tavily | library tool | external prices only |

Business rules live in `src/catalog.js` (`searchProduct`, `filterProducts`,
`checkStock`, `bundleTotal`) and are tested without the LLM: inclusive budget
boundary, numeric RAM parsing, products without RAM excluded by a RAM filter,
zero stock, unknown products, bundles over budget.

Recommendation rules are enforced in the prompt: out-of-stock products are never
presented as purchasable, Tavily is not used for store price or stock, external
prices are labelled as listings from other sellers, and exact like-for-like
claims require matching model identifiers.

## Sources

Tavily results include URLs, but models tend to drop them when writing prose.
`collectSourceUrls` reads only tool messages, dedupes, and if the final answer
contains no URL, appends `Sources: <urls>` from the results actually retrieved.
Nothing is invented; when search returns nothing, nothing is appended.

## Acceptance results (live)

| Prompt | Response |
| --- | --- |
| Price of MacBook Air? | INR 90,000, 3 in stock |
| Laptops ≤ INR 60,000? | Lenovo 45,000, ASUS 55,000, Dell 60,000 out of stock |
| Is Dell Inspiron available? | Out of stock |
| Available 16GB laptop ≤ 60,000 | ASUS Vivobook recommended; Dell named but out of stock |
| Compare ASUS with online prices | Store price from tool, external range from Tavily, cites 2 real URLs, notes variant uncertainty |
| Laptop + accessories ≤ 60,000 | Lenovo + mouse bundle, INR 46,500 via `calculate_bundle` |
| What is an operating system? | Direct answer, no tool calls |

Tool log confirms Tavily runs only on the comparison prompt; internal questions
used `search_product` or `filter_products` alone. One earlier comparison answer
came from a stale server process and lacked links; after restart the same prompt
returned two URLs from the actual results.

`npm test`: 18/18.

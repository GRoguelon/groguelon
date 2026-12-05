---
title: 'Introducing Dowser: Elasticsearch and OpenSearch clients for Elixir that speak the API'
date: 2026-12-04T12:30:00-06:00
draft: false
ai_assisted: true
description: 'Two Elixir clients for Elasticsearch and OpenSearch that follow the official API names. Built for search, LLM logs and RAG, and proven in production at scale.'
---

If you have ever used Elasticsearch or OpenSearch from Elixir, you know the feeling: the
official documentation says one thing, and your client library says another. Today I want to
introduce two libraries I built to close that gap:

- [**dowser_elasticsearch**](https://github.com/GRoguelon/dowser_elasticsearch) for Elasticsearch
- [**dowser_opensearch**](https://github.com/GRoguelon/dowser_opensearch) for OpenSearch

## The problem: clients that don't speak the database's language

Elasticsearch and OpenSearch both publish a large, well-documented REST API. Every endpoint has a
name: `search`, `count`, `create_index`, `index_exists`, `delete`… Yet I couldn't find an Elixir
library that simply follows those names. Most clients either give you a thin HTTP wrapper where you
build URLs by hand, or invent their own vocabulary on top of the API.

Both approaches have a cost. With a raw HTTP wrapper, every call repeats paths, verbs and error
handling. With a custom vocabulary, you read the official docs, then have to translate them into the
library's dialect.

Dowser takes the opposite approach: **one module per API group, one function per endpoint, named
after the operation in the official API**. If the docs call it `create_index`, the function is
`create_index`. You can read the Elasticsearch or OpenSearch reference and know which function to
call.

## Why these databases matter even more in the age of AI

Elasticsearch and OpenSearch are often thought of as "the search box behind a website", but they have
become two of the most useful building blocks for AI products:

- **LLM logs and observability.** Every prompt, response, token count, latency and tool call is a
  document. These databases are built to ingest huge volumes of semi-structured data, and then let you
  search, filter and aggregate it. "Which prompts were slowest last week?" or "show me every
  conversation where the model refused" become one query.
- **RAG (Retrieval-Augmented Generation).** Both support vector fields and k-nearest-neighbor search
  alongside classic full-text search. That means one database can store your documents, their
  embeddings and their metadata, and run *hybrid* search (keywords + meaning) to find the right
  context to give an LLM.

If you are building AI features in Elixir, having a solid client for these databases is not a
nice-to-have anymore.

## Battle-tested in production

Dowser is not a weekend experiment. It runs in production, serving indices that hold **millions of
documents**. That shaped its design:

- **Streaming** large result sets lazily with point-in-time and `search_after`, so you can walk an
  entire index without loading it into memory.
- **Migrations** with `mix dowser.migrate` and `mix dowser.rollback`, so index mappings are
  versioned like your database schema.
- **Type casting** of dates, ranges, IPs and geo points into proper Elixir terms, based on the index
  mappings.
- **Testability** by stubbing the HTTP layer or mocking the repo with Mox or Mimic.

## Getting started in five minutes

The examples below use Elasticsearch. For OpenSearch, swap `Elasticsearch` for `OpenSearch` in the
module names; the API is the same.

### 1. Install

```elixir
# mix.exs
def deps do
  [
    {:dowser_elasticsearch, "~> 0.6.0"}
    # or {:dowser_opensearch, "~> 0.4.0"}
  ]
end
```

### 2. Define a repo for your cluster

If you know Ecto, this will feel familiar:

```elixir
defmodule MyApp.Search do
  use Dowser.Elasticsearch.Repo, otp_app: :my_app
end
```

```elixir
# config/runtime.exs
config :my_app, MyApp.Search,
  endpoint: System.get_env("ELASTICSEARCH_URL", "http://localhost:9200")

config :dowser_elasticsearch, default_repo: MyApp.Search
```

Then add `MyApp.Search` to the children of your application's supervision tree.

### 3. Call the API

```elixir
alias Dowser.Elasticsearch.{Document, Index, Search}

Index.create_index!(%{mappings: %{properties: %{title: %{type: "text"}}}}, "posts")

{:ok, %{"_id" => id}} = Document.index(%{title: "hello"}, "posts")

%{query: %{match: %{title: "hello"}}}
|> Search.search(index: "posts")
# {:ok, %{"hits" => %{...}}}
```

Every function comes in two flavors: `search/2` returns `{:ok, body}` or `{:error, error}`, and
`search!/2` returns the body or raises. The request body comes first, so calls pipe naturally.

### 4. Bind an index with a repository

To avoid repeating the index name everywhere, define a repository for it:

```elixir
defmodule MyApp.Posts do
  use Dowser.Elasticsearch.Repository,
    index: "posts",
    only: [
      search: [:search, :count],
      document: [:index, :get, :delete, :exists]
    ]
end

MyApp.Posts.search!(%{query: %{match_all: %{}}})
```

### 5. A taste of RAG

Because Dowser sends the official request bodies as-is, vector search needs no special support.
Store embeddings in a `dense_vector` field and query it with `knn`:

```elixir
Index.create_index!(
  %{mappings: %{properties: %{
    text: %{type: "text"},
    embedding: %{type: "dense_vector", dims: 1536, similarity: "cosine"}
  }}},
  "chunks"
)

%{knn: %{field: "embedding", query_vector: embedding, k: 5, num_candidates: 50}}
|> Search.search!(index: "chunks")
```

## Try it

Both libraries are open source under the MIT license. The READMEs cover streaming, migrations,
type casting and testing in more detail:

- [dowser_elasticsearch on GitHub](https://github.com/GRoguelon/dowser_elasticsearch)
- [dowser_opensearch on GitHub](https://github.com/GRoguelon/dowser_opensearch)

Feedback, issues and pull requests are very welcome. And if you are using Elasticsearch or
OpenSearch for AI workloads in Elixir, I'd love to hear how.

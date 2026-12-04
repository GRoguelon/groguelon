---
title: 'Presentamos Dowser: clientes de Elasticsearch y OpenSearch para Elixir que hablan el idioma de la API'
date: 2026-12-04T12:30:00-06:00
draft: false
description: 'Dos clientes de Elixir para Elasticsearch y OpenSearch fieles a los nombres de la API oficial. Para búsqueda, logs de LLM y RAG, probados en producción.'
source_hash: 4eeaebdbcf54
machine_translated: true
---

Si alguna vez usaste Elasticsearch u OpenSearch desde Elixir, conoces la sensación: la documentación
oficial dice una cosa y tu librería cliente dice otra. Hoy quiero presentarte dos librerías que
desarrollé para cerrar esa brecha:

- [**dowser_elasticsearch**](https://github.com/GRoguelon/dowser_elasticsearch) para Elasticsearch
- [**dowser_opensearch**](https://github.com/GRoguelon/dowser_opensearch) para OpenSearch

## El problema: clientes que no hablan el idioma de la base de datos

Tanto Elasticsearch como OpenSearch publican una API REST amplia y bien documentada. Cada endpoint
tiene un nombre: `search`, `count`, `create_index`, `index_exists`, `delete`… Aun así, no encontré
ninguna librería de Elixir que simplemente siguiera esos nombres. La mayoría de los clientes te dan un
wrapper HTTP muy delgado en el que armas las URL a mano, o bien inventan su propio vocabulario encima
de la API.

Ambos enfoques tienen un costo. Con un wrapper HTTP básico, cada llamada repite rutas, verbos y manejo
de errores. Con un vocabulario propio, lees la documentación oficial y luego tienes que traducirla al
dialecto de la librería.

Dowser hace lo contrario: **un módulo por grupo de la API, una función por endpoint, con el nombre de
la operación en la API oficial**. Si la documentación la llama `create_index`, la función se llama
`create_index`. Puedes leer la referencia de Elasticsearch u OpenSearch y saber qué función llamar.

## Por qué estas bases de datos importan todavía más en la era de la IA

Muchas veces se piensa en Elasticsearch y OpenSearch como "la barra de búsqueda detrás de un sitio
web", pero se han convertido en dos de los componentes más útiles para crear productos de IA:

- **Logs y observabilidad de LLM.** Cada prompt, respuesta, conteo de tokens, latencia y llamada a
  herramientas es un documento. Estas bases de datos están hechas para ingerir enormes volúmenes de
  datos semiestructurados y luego permitirte buscarlos, filtrarlos y agregarlos. "¿Qué prompts fueron
  los más lentos la semana pasada?" o "muéstrame todas las conversaciones en las que el modelo se negó
  a responder" se resuelven con una sola consulta.
- **RAG (Retrieval-Augmented Generation).** Ambas soportan campos vectoriales y búsqueda de k vecinos
  más cercanos, además de la búsqueda de texto completo clásica. Eso significa que una sola base de
  datos puede guardar tus documentos, sus embeddings y sus metadatos, y hacer búsqueda *híbrida*
  (palabras clave + significado) para encontrar el contexto correcto que le darás a un LLM.

Si estás desarrollando funcionalidades de IA en Elixir, tener un cliente sólido para estas bases de
datos ya no es un lujo.

## Probado en producción

Dowser no es un experimento de fin de semana. Corre en producción, atendiendo índices con **millones
de documentos**. Eso definió su diseño:

- **Streaming** perezoso de grandes conjuntos de resultados con point-in-time y `search_after`, para
  que puedas recorrer un índice completo sin cargarlo en memoria.
- **Migraciones** con `mix dowser.migrate` y `mix dowser.rollback`, para que los mappings de los
  índices se versionen igual que el esquema de tu base de datos.
- **Conversión de tipos** de fechas, rangos, IPs y puntos geográficos a términos de Elixir adecuados,
  con base en los mappings del índice.
- **Facilidad para hacer pruebas** sustituyendo la capa HTTP con un stub o simulando el repo con Mox
  o Mimic.

## Empieza en cinco minutos

Los ejemplos de abajo usan Elasticsearch. Para OpenSearch, cambia `Elasticsearch` por `OpenSearch` en
los nombres de los módulos; la API es la misma.

### 1. Instalación

```elixir
# mix.exs
def deps do
  [
    {:dowser_elasticsearch, "~> 0.6.0"}
    # or {:dowser_opensearch, "~> 0.4.0"}
  ]
end
```

### 2. Define un repo para tu clúster

Si conoces Ecto, esto te va a resultar familiar:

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

Después agrega `MyApp.Search` a los hijos del árbol de supervisión de tu aplicación.

### 3. Llama a la API

```elixir
alias Dowser.Elasticsearch.{Document, Index, Search}

Index.create_index!(%{mappings: %{properties: %{title: %{type: "text"}}}}, "posts")

{:ok, %{"_id" => id}} = Document.index(%{title: "hello"}, "posts")

%{query: %{match: %{title: "hello"}}}
|> Search.search(index: "posts")
# {:ok, %{"hits" => %{...}}}
```

Cada función viene en dos versiones: `search/2` devuelve `{:ok, body}` o `{:error, error}`, y
`search!/2` devuelve el cuerpo o lanza una excepción. El cuerpo de la petición va primero, así que las
llamadas se encadenan de forma natural con el pipe.

### 4. Vincula un índice con un repository

Para no repetir el nombre del índice por todos lados, define un repository para él:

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

### 5. Una probadita de RAG

Como Dowser envía los cuerpos de petición oficiales tal cual, la búsqueda vectorial no necesita ningún
soporte especial. Guarda los embeddings en un campo `dense_vector` y consúltalo con `knn`:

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

## Pruébalo

Ambas librerías son de código abierto, con licencia MIT. Los README explican con más detalle el
streaming, las migraciones, la conversión de tipos y las pruebas:

- [dowser_elasticsearch en GitHub](https://github.com/GRoguelon/dowser_elasticsearch)
- [dowser_opensearch en GitHub](https://github.com/GRoguelon/dowser_opensearch)

Tus comentarios, issues y pull requests son más que bienvenidos. Y si usas Elasticsearch u OpenSearch
para cargas de trabajo de IA en Elixir, me encantaría saber cómo.

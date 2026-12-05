---
title: 'Dowser : des clients Elasticsearch et OpenSearch pour Elixir qui parlent le langage de l''API'
date: 2026-12-04T12:30:00-06:00
draft: false
description: 'Deux clients Elixir pour Elasticsearch et OpenSearch fidèles aux noms de l''API officielle. Pour la recherche, les logs de LLM et le RAG, éprouvés en production.'
source_hash: 2b3ffb4f5562
machine_translated: true
---

Si vous avez déjà utilisé Elasticsearch ou OpenSearch depuis Elixir, vous connaissez cette impression : la
documentation officielle dit une chose, et votre bibliothèque cliente en dit une autre. Aujourd'hui, je
vous présente deux bibliothèques que j'ai créées pour combler cet écart :

- [**dowser_elasticsearch**](https://github.com/GRoguelon/dowser_elasticsearch) pour Elasticsearch
- [**dowser_opensearch**](https://github.com/GRoguelon/dowser_opensearch) pour OpenSearch

## Le problème : des clients qui ne parlent pas la langue de la base de données

Elasticsearch et OpenSearch publient tous deux une API REST riche et bien documentée. Chaque endpoint
porte un nom : `search`, `count`, `create_index`, `index_exists`, `delete`… Pourtant, je n'ai trouvé
aucune bibliothèque Elixir qui reprenne simplement ces noms. La plupart des clients se contentent d'une
fine surcouche HTTP où l'on construit les URL à la main, ou bien inventent leur propre vocabulaire
par-dessus l'API.

Les deux approches ont un coût. Avec une simple surcouche HTTP, chaque appel répète les chemins, les
verbes et la gestion des erreurs. Avec un vocabulaire maison, vous lisez la documentation officielle,
puis vous devez la traduire dans le dialecte de la bibliothèque.

Dowser fait le choix inverse : **un module par groupe d'API, une fonction par endpoint, nommée
d'après l'opération de l'API officielle**. Si la documentation l'appelle `create_index`, la fonction
s'appelle `create_index`. Il suffit de lire la référence d'Elasticsearch ou d'OpenSearch pour savoir
quelle fonction appeler.

## Pourquoi ces bases de données comptent encore plus à l'ère de l'IA

On voit souvent Elasticsearch et OpenSearch comme « le champ de recherche derrière un site web », mais
ils sont devenus deux des briques les plus utiles pour construire des produits d'IA :

- **Logs et observabilité des LLM.** Chaque prompt, réponse, nombre de tokens, latence et appel d'outil
  est un document. Ces bases de données sont conçues pour ingérer d'énormes volumes de données
  semi-structurées, puis pour les rechercher, les filtrer et les agréger. « Quels prompts ont été les
  plus lents la semaine dernière ? » ou « montre-moi toutes les conversations où le modèle a refusé »
  tiennent en une seule requête.
- **RAG (Retrieval-Augmented Generation).** Les deux prennent en charge les champs vectoriels et la
  recherche des k plus proches voisins, en plus de la recherche plein texte classique. Une seule base
  de données peut donc stocker vos documents, leurs embeddings et leurs métadonnées, et effectuer une
  recherche *hybride* (mots-clés + sens) pour trouver le bon contexte à fournir à un LLM.

Si vous développez des fonctionnalités d'IA en Elixir, disposer d'un client solide pour ces bases de
données n'est plus un simple bonus.

## Éprouvé en production

Dowser n'est pas une expérience de week-end. Il tourne en production, sur des index qui contiennent
**des millions de documents**. Cela a façonné sa conception :

- **Streaming** paresseux de gros volumes de résultats grâce au point-in-time et à `search_after`,
  pour parcourir un index entier sans le charger en mémoire.
- **Migrations** avec `mix dowser.migrate` et `mix dowser.rollback`, pour versionner les mappings
  d'index comme le schéma de votre base de données.
- **Conversion de types** des dates, plages, adresses IP et points géographiques en termes Elixir
  adaptés, à partir des mappings de l'index.
- **Testabilité** en remplaçant la couche HTTP par un stub ou en simulant le repo avec Mox ou Mimic.

## Démarrer en cinq minutes

Les exemples ci-dessous utilisent Elasticsearch. Pour OpenSearch, remplacez `Elasticsearch` par
`OpenSearch` dans les noms de modules ; l'API est la même.

### 1. Installation

```elixir
# mix.exs
def deps do
  [
    {:dowser_elasticsearch, "~> 0.6.0"}
    # or {:dowser_opensearch, "~> 0.4.0"}
  ]
end
```

### 2. Définir un repo pour votre cluster

Si vous connaissez Ecto, vous serez en terrain connu :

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

Ajoutez ensuite `MyApp.Search` aux enfants de l'arbre de supervision de votre application.

### 3. Appeler l'API

```elixir
alias Dowser.Elasticsearch.{Document, Index, Search}

Index.create_index!(%{mappings: %{properties: %{title: %{type: "text"}}}}, "posts")

{:ok, %{"_id" => id}} = Document.index(%{title: "hello"}, "posts")

%{query: %{match: %{title: "hello"}}}
|> Search.search(index: "posts")
# {:ok, %{"hits" => %{...}}}
```

Chaque fonction existe en deux variantes : `search/2` renvoie `{:ok, body}` ou `{:error, error}`, et
`search!/2` renvoie directement le corps ou lève une exception. Le corps de la requête vient en premier,
ce qui permet d'enchaîner naturellement les appels avec le pipe.

### 4. Associer un index à un repository

Pour éviter de répéter le nom de l'index partout, définissez un repository dédié :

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

### 5. Un avant-goût du RAG

Comme Dowser envoie les corps de requête officiels tels quels, la recherche vectorielle ne demande aucune
prise en charge particulière. Stockez les embeddings dans un champ `dense_vector` et interrogez-le avec
`knn` :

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

## À vous de jouer

Les deux bibliothèques sont open source, sous licence MIT. Les README détaillent le streaming, les
migrations, la conversion de types et les tests :

- [dowser_elasticsearch sur GitHub](https://github.com/GRoguelon/dowser_elasticsearch)
- [dowser_opensearch sur GitHub](https://github.com/GRoguelon/dowser_opensearch)

Vos retours, issues et pull requests sont les bienvenus. Et si vous utilisez Elasticsearch ou
OpenSearch pour des usages d'IA en Elixir, j'aimerais beaucoup savoir comment.

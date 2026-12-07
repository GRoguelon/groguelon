---
title: 'Après l’ElixirConf US 2026 : l’IA semble au point mort, et Elixir a une carte à jouer'
date: 2026-12-11T06:00:00-06:00
draft: false
ai_assisted: true
description: 'Retour sur l’ElixirConf US 2026 : le débat sur l’IA semblait terne et un peu perdu. Elixir peut en faire une opportunité, avec de meilleurs outils et un socle.'
source_hash: 44f038c92942
machine_translated: true
---

Début septembre, j’étais à l’[ElixirConf US 2026](https://elixirconf.com/) à Chicago. J’ai mis du temps à
mettre mes idées par écrit, parce que ce ne sont pas celles que je m’attendais à avoir. Je suis rentré avec
une impression que je n’avais pas eue l’année précédente : sur le sujet de l’IA et des LLM, la communauté
semblait un peu perdue, et un peu à l’arrêt.

Ce sont des notes, pas un compte rendu. Ce sont mes impressions, tirées des conférences que j’ai vues et
des discussions que j’ai eues dans les couloirs.

## Une communauté un peu perdue

Une partie de l’explication tient au rythme. Les modèles, les outils et les pratiques changent toutes les
quelques semaines. Ce que vous avez appris au printemps est dépassé à l’automne, et il est difficile de se
forger un avis stable, et encore plus une base de code stable, sur un terrain qui ne cesse de bouger.

L’autre partie m’a davantage surpris : les gens peinent à trouver de nouveaux cas d’usage. Tout le monde a
essayé le chatbot, le résumé, l’assistant de code. Au-delà, beaucoup des personnes avec qui j’ai parlé ne
savaient pas trop quoi construire ensuite, ni même si cela valait la peine.

Et ce n’était pas seulement les participants. En discutant avec les sponsors, j’ai eu la même impression.
Tout le monde avance vite, livre des fonctionnalités d’IA et adopte de nouveaux outils, mais personne ne
semblait vraiment savoir où tout cela mène. Beaucoup de vitesse, peu de direction.

## Les processus sont la partie intéressante, et la partie difficile

Les discussions les plus intéressantes ne portaient pas sur les modèles. Elles portaient sur les
processus : comment utiliser des workflows agentiques pour améliorer le cycle de vie du développement
logiciel lui-même. Relire du code, trier les tickets, écrire et maintenir les tests, garder la
documentation à jour, faire tourner plusieurs agents sur le même projet.

Mais là aussi, j’ai vu des gens en difficulté. Tout le monde s’accorde à dire qu’il y a quelque chose à en
tirer. Peu ont trouvé comment le faire fonctionner de façon fiable dans leur équipe, avec le bon équilibre
entre ce que l’agent fait seul et les moments où l’humain garde la main.

Une partie du problème est désormais bien connue : la plus grande force des LLM, c’est qu’ils produisent
beaucoup, et leur plus grande faiblesse, c’est qu’ils produisent beaucoup. Produire est devenu bon marché.
Vérifier, non.

La conférence qui a montré que cela peut fonctionner, c’est la keynote de clôture de Zach Daniel,
[Exoskeletons, not Autopilots](https://www.youtube.com/watch?v=7smgEJkgqO8). Son idée : construire des
outils d’IA qui augmentent les ingénieurs, comme un exosquelette, plutôt qu’un pilote automatique qui les
remplace et ne laisse personne responsable. Chez Remedy, son équipe a introduit les agents pas à pas :
d’abord écrire du code avec des agents, puis un bot dans la CI, puis l’accès aux outils internes via MCP,
puis des agents déclenchés par les workflows de l’équipe, et enfin des agents proactifs qui mettent à jour
la documentation, cherchent des bugs et rédigent les notes de version chaque nuit. Résultat : plus de
2 000 changements par mois, environ quatre déploiements par jour, et moins de 1 % d’entre eux annulés.

Ce que j’en retiens, c’est que les gains ne sont pas venus d’un seul gros agent, mais de nombreuses petites
étapes, chacune apportant de la productivité tout en laissant les ingénieurs aux commandes. C’est beaucoup
de travail patient, et je pense que c’est exactement ce qui manquait à la plupart des équipes.

## Des conférences sans relief

Sur scène, les conférences sur l’IA semblaient redondantes. Nous avons vu des bibliothèques, des bonnes
pratiques et des design patterns, mais beaucoup couvraient le même terrain que l’année précédente, ou se
recoupaient entre elles. Des wrappers autour d’une API, de la recherche par embeddings, des prompts sous
forme de code. Utile, mais rien qui fasse avancer la discussion.

Je ne le dis pas pour critiquer les intervenants. Je pense que cela reflète où nous en sommes : les choses
faciles ont été faites, et l’étape suivante n’est pas encore évidente.

Le même sentiment se retrouve dans l’écosystème lui-même. Il n’y a pas eu de grands changements dans Ecto,
Phoenix ou Elixir cette année. Le système de types graduel est un très bel ajout, et il rendra les LLM plus
fiables pour écrire du code Elixir, puisque le compilateur pourra détecter davantage de leurs erreurs. Mais
c’est la suite d’un travail commencé il y a des années, et l’on sent que la communauté cherche sa prochaine
étape.

## Pourquoi c’est une opportunité pour Elixir

Je pense que cette pause est une belle opportunité pour Elixir, pour deux raisons.

La première, c’est qu’Elixir est l’un des meilleurs langages pour écrire du code avec un LLM. La syntaxe
est réduite et cohérente, le code est expressif, les données sont immuables, et les fonctions sont
explicites sur ce qu’elles prennent et renvoient. Le pattern matching et les petits modules rendent le code
facile à lire, pour les humains comme pour les modèles. Je ne suis pas le seul à le dire : José Valim
défend cette idée dans
[Why Elixir is the best language for AI](https://dashbit.co/blog/why-elixir-best-language-for-ai),
en s’appuyant sur [une étude de Tencent](https://autocodebench.github.io) où Elixir obtenait le meilleur
taux de réussite, tous modèles confondus, parmi 20 langages de programmation.

La seconde, c’est que la BEAM dispose déjà des outils dont les workflows agentiques ont besoin, et que
d’autres écosystèmes reconstruisent de zéro :

- **Les processus** conviennent naturellement aux agents : un processus par agent, par conversation ou
  par tâche, peu coûteux, isolé, et exécuté en parallèle.
- **Les superviseurs** gèrent les échecs que les appels aux LLM et les outils produisent en permanence :
  timeouts, limites de débit, réponses incorrectes.
- **Le travail long et durable** est déjà un problème résolu, avec les GenServers, et avec des
  bibliothèques comme Oban pour les jobs qui doivent survivre à un redémarrage.
- **LiveView et PubSub** permettent de diffuser facilement la progression d’un agent à un utilisateur, et
  de garder un humain dans la boucle grâce à une interface en temps réel.

Et rien de tout cela n’est propre à l’IA. Les mêmes briques fonctionnent pour n’importe quel workflow,
agentique ou non.

Je pense donc qu’Elixir devrait investir dans deux choses.

## D’abord : des outils pour développer avec les LLM

La première, c’est l’expérience développeur quand on écrit de l’Elixir *avec* un LLM. Le langage s’y
prête bien, mais l’outillage autour peut faire beaucoup plus :

- **Faire tourner des agents en parallèle** sur le même projet : plusieurs serveurs, suites de tests et
  bases de données côte à côte, sans conflit. Aujourd’hui, cela demande quelques modifications manuelles,
  que j’ai décrites dans [un précédent article](/blog/parallel-agents-phoenix/). Cela devrait fonctionner
  directement.
- **L’introspection pour le LLM.** La BEAM est l’un des runtimes les plus introspectables qui soient : on
  peut observer n’importe quel processus en cours d’exécution, son état, ses messages. Exposer cela aux
  agents via des serveurs MCP, des LSP et des outils similaires leur permettrait de comprendre une
  application en fonctionnement, et pas seulement son code source.
- **Garder l’humain dans la boucle.** De meilleurs outils ne devraient pas signifier que l’agent travaille
  seul. Ils devraient permettre au développeur de voir plus facilement ce que fait l’agent, de le
  comprendre, et de décider.

## Ensuite : un socle pour construire des fonctionnalités agentiques

La seconde, ce sont les bibliothèques pour construire des applications *au-dessus* des LLM. Aujourd’hui,
Elixir n’a pas de client LLM officiel, pas de manière standard d’écrire des agents, pas de référence pour
la recherche documentaire. Il existe de bonnes bibliothèques pour chacun de ces sujets, mais pas de
consensus, et chaque projet choisit une stack différente.

Et appeler un modèle, c’est la partie facile. La partie difficile, c’est d’exécuter des workflows
agentiques à grande échelle : des centaines, puis des milliers d’agents en même temps, et tout ce qui les
entoure. Déboguer un agent qui a pris un mauvais virage dix étapes plus tôt. Auditer ce que chaque agent a
fait, avec quelles données et quelles permissions. Sécuriser les outils qu’ils peuvent appeler. Maîtriser
les performances et les coûts. Cette couche autour du modèle, la boucle, les outils, le contexte et les
garde-fous, c’est ce qu’on appelle le *harness*, et c’est là que se trouve l’essentiel du travail.

C’est aussi là que la BEAM brille. Les processus isolés, les arbres de supervision, la distribution entre
nœuds, `:telemetry`, et la capacité d’inspecter et de tracer n’importe quel processus en cours ont été
conçus exactement pour ce type de système : de nombreuses petites unités de travail, concurrentes et de
longue durée, qui échouent et doivent être observées.

Elixir l’a déjà fait. Phoenix est devenu le socle du web, et LiveView celui des interfaces réactives. Tous
deux ont donné à la communauté une base commune, des conventions partagées, et un endroit où les efforts
s’additionnent au lieu de se disperser entre projets concurrents.

Je pense que l’IA et les LLM ont besoin de la même chose en Elixir : un socle pour les clients de modèles,
les outils, les agents et les workflows, et le harness pour les exécuter à grande échelle, construit sur ce
que la BEAM fait déjà bien. Quelque chose sur quoi l’on puisse s’appuyer pour construire la prochaine
génération d’applications, plutôt que de choisir entre une dizaine d’options à moitié terminées.

## Pour conclure

Le débat sur l’IA a semblé au point mort cette année, à l’ElixirConf comme ailleurs. Je n’y vois pas une
mauvaise nouvelle. C’est le moment où l’engouement retombe et où l’on construit des fondations solides.
Elixir a le langage et le runtime pour cela. Ce qu’il lui faut maintenant, ce sont les outils et la base
commune, et la communauté est bien placée pour construire les deux.

Si vous étiez à Chicago et avez ressenti la même chose, ou l’inverse, j’aimerais beaucoup en discuter avec
vous.

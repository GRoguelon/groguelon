---
title: 'Después de ElixirConf US 2026: la IA parece estancada, y Elixir tiene la oportunidad de liderar'
date: 2026-12-11T06:00:00-06:00
draft: false
ai_assisted: true
description: 'Notas de ElixirConf US 2026: la conversación sobre IA se sintió plana y algo perdida. Elixir puede volverla una oportunidad, con mejores herramientas y una base.'
source_hash: 44f038c92942
machine_translated: true
---

A principios de septiembre estuve en [ElixirConf US 2026](https://elixirconf.com/) en Chicago. Me tomó un
tiempo poner mis ideas por escrito, porque no son las que esperaba tener. Regresé con una sensación que no
había tenido el año anterior: en lo que se refiere a la IA y los LLM, la comunidad parecía un poco perdida,
y un poco estancada.

Esto son notas, no un reporte. Son mis impresiones, a partir de las charlas que vi y de las conversaciones
que tuve en los pasillos.

## Una comunidad un poco perdida

Una parte tiene que ver con el ritmo. Los modelos, las herramientas y las prácticas cambian cada pocas
semanas. Lo que aprendiste en primavera ya es obsoleto en otoño, y es difícil formarse una opinión estable,
y menos aún una base de código estable, sobre un terreno que no deja de moverse.

La otra parte me sorprendió más: a la gente le cuesta encontrar nuevos casos de uso. Todos ya probaron el
chatbot, el resumen, el asistente de código. Más allá de eso, muchas de las personas con las que hablé no
tenían claro qué construir después, ni si valía la pena construir algo.

Y no eran solo los asistentes. Al platicar con los patrocinadores tuve la misma sensación. Todos avanzan
rápido, lanzan funcionalidades de IA y adoptan nuevas herramientas, pero nadie parecía tener muy claro
hacia dónde va todo esto. Mucha velocidad, poca dirección.

## Los procesos son la parte interesante, y la parte difícil

Las conversaciones más interesantes no fueron sobre modelos. Fueron sobre procesos: cómo usar flujos de
trabajo agénticos para mejorar el propio ciclo de vida de la ingeniería de software. Revisar código,
clasificar issues, escribir y mantener pruebas, mantener la documentación al día, ejecutar varios agentes
en el mismo proyecto.

Pero aquí también vi a gente batallando. Todos coinciden en que ahí hay algo. Pocos han encontrado la forma
de hacerlo funcionar de manera confiable en su equipo, con el equilibrio correcto entre lo que el agente
hace por su cuenta y los momentos en que el humano sigue involucrado.

Una parte del problema ya es bien conocida: la mayor fortaleza de los LLM es que producen muchísimo, y su
mayor debilidad es que producen muchísimo. Producir se volvió barato. Revisarlo, no.

La charla que demostró que sí puede funcionar fue la keynote de cierre de Zach Daniel,
[Exoskeletons, not Autopilots](https://www.youtube.com/watch?v=7smgEJkgqO8). Su idea: construir
herramientas de IA que potencien a los ingenieros, como un exoesqueleto, en lugar de un piloto automático
que los reemplace y no deje a nadie como responsable. En Remedy, su equipo introdujo los agentes paso a
paso: primero escribir código con agentes, luego un bot corriendo en CI, luego acceso a herramientas
internas mediante MCP, luego agentes activados por los flujos de trabajo del equipo y, por último, agentes
proactivos que actualizan la documentación, buscan bugs y escriben las notas de versión cada noche. El
resultado son más de 2,000 cambios al mes, unos cuatro despliegues al día, y menos del 1% de ellos
revertidos.

Lo que me llevo es que las ganancias no vinieron de un solo agente grande, sino de muchos pasos pequeños,
cada uno sumando productividad sin quitarles el control a los ingenieros. Es mucho trabajo paciente, y creo
que es justo lo que le faltaba a la mayoría de los equipos.

## Las charlas se sintieron planas

En el escenario, las charlas sobre IA se sintieron repetitivas. Vimos bibliotecas, buenas prácticas y
patrones de diseño, pero muchas cubrían lo mismo que el año anterior, o lo mismo entre sí. Wrappers sobre
una API, búsqueda con embeddings, prompts como código. Útil, pero nada que hiciera avanzar la conversación.

No lo digo como crítica a los ponentes. Creo que refleja dónde estamos: lo fácil ya está hecho, y el
siguiente paso todavía no es evidente.

La misma sensación se nota en el propio ecosistema. No hubo grandes cambios en Ecto, Phoenix ni Elixir este
año. El sistema de tipos gradual es una gran adición, y hará que los LLM sean más confiables al escribir
código Elixir, ya que el compilador podrá detectar más de sus errores. Pero es la continuación de un trabajo
que empezó hace años, y se siente que la comunidad está buscando su siguiente paso.

## Por qué esta es la oportunidad de Elixir

Creo que esta pausa es una gran oportunidad para Elixir, por dos razones.

La primera es que Elixir es uno de los mejores lenguajes para escribir código con un LLM. La sintaxis es
pequeña y consistente, el código es expresivo, los datos son inmutables y las funciones son explícitas
sobre lo que reciben y lo que devuelven. El pattern matching y los módulos pequeños hacen que el código sea
fácil de leer, para humanos y para modelos. No soy el único que lo dice: José Valim lo argumenta en
[Why Elixir is the best language for AI](https://dashbit.co/blog/why-elixir-best-language-for-ai),
con base en [un estudio de Tencent](https://autocodebench.github.io) en el que Elixir tuvo la tasa de
resolución más alta entre todos los modelos, de entre 20 lenguajes de programación.

La segunda es que la BEAM ya tiene las herramientas que necesitan los flujos de trabajo agénticos, y que
otros ecosistemas están reconstruyendo desde cero:

- **Los procesos** encajan de forma natural con los agentes: un proceso por agente, por conversación o por
  tarea, baratos, aislados y ejecutándose en paralelo.
- **Los supervisores** manejan las fallas que las llamadas a LLM y las herramientas producen todo el
  tiempo: timeouts, límites de tasa, respuestas incorrectas.
- **El trabajo de larga duración y persistente** ya está resuelto, con GenServers y con bibliotecas como
  Oban para los jobs que deben sobrevivir a un reinicio.
- **LiveView y PubSub** facilitan transmitir el avance de un agente a un usuario, y mantener a un humano
  involucrado con una interfaz en tiempo real.

Y nada de esto es exclusivo de la IA. Los mismos bloques sirven para cualquier flujo de trabajo, agéntico o
no.

Así que creo que Elixir debería invertir en dos cosas.

## Primero: herramientas para desarrollar con LLM

La primera es la experiencia de desarrollo al escribir Elixir *con* un LLM. El lenguaje se presta muy bien,
pero las herramientas a su alrededor pueden hacer mucho más:

- **Ejecutar agentes en paralelo** en el mismo proyecto: varios servidores, suites de pruebas y bases de
  datos lado a lado, sin conflictos. Hoy requiere algunos cambios manuales, que describí en
  [un artículo anterior](/blog/parallel-agents-phoenix/). Debería funcionar de entrada.
- **Introspección para el LLM.** La BEAM es uno de los runtimes más introspectables que existen: puedes
  observar cualquier proceso en ejecución, su estado, sus mensajes. Exponer eso a los agentes mediante
  servidores MCP, LSP y herramientas similares les permitiría entender una aplicación en ejecución, no solo
  su código fuente.
- **Mantener al humano involucrado.** Mejores herramientas no deberían significar que el agente trabaje
  solo. Deberían hacer más fácil que el desarrollador vea lo que hace el agente, lo entienda y decida.

## Segundo: una base para construir funcionalidades agénticas

La segunda son las bibliotecas para construir aplicaciones *sobre* los LLM. Hoy, Elixir no tiene un cliente
de LLM oficial, ni una forma estándar de escribir agentes, ni una referencia para la recuperación de
información. Hay buenas bibliotecas para cada una de estas cosas, pero no hay consenso, y cada proyecto
elige un stack distinto.

Y llamar a un modelo es la parte fácil. Lo difícil es ejecutar flujos de trabajo agénticos a escala:
cientos, luego miles de agentes al mismo tiempo, y todo lo que los rodea. Depurar un agente que tomó un mal
camino diez pasos atrás. Auditar lo que hizo cada agente, con qué datos y con qué permisos. Asegurar las
herramientas que pueden llamar. Mantener bajo control el rendimiento y los costos. Esta capa alrededor del
modelo, el ciclo, las herramientas, el contexto y las salvaguardas, es lo que se conoce como el *harness*,
y es donde está la mayor parte del trabajo.

Ahí es también donde la BEAM brilla. Los procesos aislados, los árboles de supervisión, la distribución
entre nodos, `:telemetry` y la capacidad de inspeccionar y rastrear cualquier proceso en ejecución fueron
diseñados justamente para este tipo de sistema: muchas unidades de trabajo pequeñas, concurrentes y de larga
duración, que fallan y que hay que observar.

Elixir ya lo ha hecho antes. Phoenix se convirtió en la base para la web, y LiveView en la base para las
interfaces reactivas. Ambos le dieron a la comunidad una base común, convenciones compartidas y un lugar
donde los esfuerzos se suman en lugar de dispersarse entre proyectos que compiten entre sí.

Creo que la IA y los LLM necesitan lo mismo en Elixir: una base para clientes de modelos, herramientas,
agentes y flujos de trabajo, y el harness para ejecutarlos a escala, construida sobre lo que la BEAM ya hace
bien. Algo en lo que la gente pueda apoyarse para construir la siguiente generación de aplicaciones, en
lugar de elegir entre una docena de opciones a medio terminar.

## Para cerrar

La conversación sobre IA se sintió estancada este año, en ElixirConf y en otros lugares. No lo veo como una
mala noticia. Es el momento en que el hype se desvanece y se construyen las bases sólidas. Elixir tiene el
lenguaje y el runtime para ello. Lo que necesita ahora son las herramientas y la base común, y la comunidad
está bien posicionada para construir ambas.

Si estuviste en Chicago y sentiste lo mismo, o lo contrario, me encantaría que me lo contaras.

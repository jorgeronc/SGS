# SGS — Manual de uso: Rol de Turnos

**Módulo:** Rol de turnos (Vigilancia en sitio)
**Versión del manual:** 1.1 (con guardias internos/externos y empresas externas) · Diciembre 2026

> Este manual describe cómo funciona el módulo y sus **reglas de negocio**, para que el usuario lo entienda. Al final del ciclo de ajustes se le agregarán las **imágenes** ilustrativas.

## Para quién sirve este módulo

El Rol de turnos está pensado para dos escenarios, con el **mismo** flujo:

- **Empresa de seguridad con varios clientes/contratos:** programa la cobertura de los sitios de cada contrato con sus guardias (propios o subcontratados).
- **Empresa que cuida sus propias instalaciones (uno o varios sitios):** programa a su personal interno (y, si subcontrata, a empresas externas).

El rol se arma **en función de los contratos y de los sitios**, y de **los guardias que corresponden a cada sitio** (internos de la casa y/o externos de las empresas asignadas a ese sitio).

---

## 1. ¿Qué es y para qué sirve?

El **Rol de turnos** es donde se programa **quién cubre qué sitio, en qué fecha y en qué horario**. Cada turno agrupa a los **guardias** y al **supervisor** responsables de uno o varios sitios durante una franja horaria.

Sirve para:
- Planear la cobertura de los sitios (puestos de servicio).
- Que la **app móvil** del guardia sepa su sitio y horario (y le permita operar solo durante su turno).
- Alimentar la **supervisión**, el **cumplimiento (SLA)** y el **relevo automático** cuando un sitio queda sin cobertura.

## 2. Conceptos clave

- **Turno (cabecera):** la unidad principal. Tiene **fecha**, **tipo de turno** (con su horario inicio–fin), un **supervisor** y un **coordinador**.
- **Guardias del turno:** el personal de posición asignado, **por sitio**.
- **Supervisor por sitio:** quién supervisa cada sitio dentro del turno (puede haber uno por sitio).
- **Tipo de contratación del guardia:** cada guardia es **Interno** (empleado de la casa) o **Externo** (de una empresa de seguridad externa). Un guardia externo pertenece **a una sola** empresa; un interno no tiene empresa.
- **Empresa de seguridad (externa):** empresa subcontratada, dada de alta en su **catálogo** (módulo *Empresas de seguridad*). Se **asigna a uno o varios sitios**; sus guardias solo entran al rol de **esos** sitios.
- **Sitio exclusivo:** un sitio puede marcarse **exclusivo** de una empresa externa (p. ej. una planta que contrata a una empresa de seguridad local). En ese caso, en ese sitio **solo** entran guardias de esa empresa (se excluyen internos y otras empresas).
- **Pool del sitio:** el conjunto de guardias que pueden cubrir un sitio = **internos** + **externos de las empresas asignadas** a ese sitio; o **solo** la empresa exclusiva si el sitio está marcado así.
- **Tipo de turno:** catálogo con nombre y horario (p. ej. "Diurno 08:00–20:00"), administrable en **Administración**. Soporta turnos que **cruzan la medianoche**.
- **Estados del turno:**
  - **Borrador:** se está armando; se puede editar libremente.
  - **Activo:** vigente; la app lo reconoce.
  - **Terminado:** su horario ya concluyó (lo marca el sistema automáticamente).
  - **Cerrado:** cerrado administrativamente.

## 3. Preparación (una sola vez)

Antes de armar roles con externos:

1. **Dar de alta la empresa externa.** *Administración → Empresas de seguridad → Agregar*: razón social, RFC, registro ante la autoridad y contacto.
2. **Asignarle sus sitios.** Abre la ficha de la empresa → **Sitios que cubre** → elige el sitio y pulsa *Asignar*. Marca **Exclusivo** si esa empresa es el único proveedor del sitio.
3. **Registrar a los guardias con su tipo.** En *Guardias*, al dar de alta (o editar) cada guardia se elige **Interno** o **Externo**; si es externo, su **empresa**. Esto es lo que determina en qué sitios puede entrar.

> Para una empresa que solo cuida sus propias instalaciones con personal propio, basta registrar a los guardias como **Internos**; no hace falta el catálogo de empresas externas.

## 4. Flujo de trabajo (paso a paso)

1. **Crear el turno (queda en Borrador).** En *Rol de turnos* se captura: supervisor, fecha, (opcional) sitio, tipo de turno y horario. Al crear, se abre el turno para armarlo.
2. **Armar el roster.** Dentro del turno, se **arrastran** guardias desde el panel **"Disponibles"** hacia cada sitio; los supervisores se colocan como supervisor del sitio. (También por selección.) El sistema **solo deja asignar a un sitio los guardias elegibles** para ese sitio (internos y/o externos de las empresas asignadas); si el guardia no corresponde, lo rechaza con un aviso.
3. **Guardar.** Los guardias quedan en el turno por sitio; los supervisores por sitio quedan registrados aparte.
4. **Activar.** Cuando corresponde (ver regla de **ventana de activación**), se pulsa **"Activar turno"** y pasa de Borrador a Activo.
5. **Operación.** Durante la franja, la app del guardia/supervisor opera; el sistema vigila la cobertura.
6. **Cierre.** Al concluir la franja, el turno pasa a **Terminado** automáticamente.

## 5. Reglas de negocio

### 5.0 Guardias que corresponden al sitio (interno / externo + empresa)
El rol de cada sitio se arma **solo** con los guardias que le corresponden:
- **Guardia interno:** puede cubrir cualquier sitio **no exclusivo**.
- **Guardia externo:** solo sitios donde **su empresa** está asignada (ficha de la empresa → *Sitios que cubre*).
- **Sitio exclusivo:** solo guardias de la **empresa exclusiva** de ese sitio (se excluyen internos y otras empresas).

El selector de sitio y el panel de **arrastre** respetan esta regla, y el **guardado** la valida de nuevo (no se puede guardar un guardia en un sitio que no le corresponde). Un mismo sitio **puede combinar** internos y externos de **varias** empresas (salvo que sea exclusivo).

### 5.1 Anti-fatiga (descanso entre turnos)
Un guardia **no puede encadenar demasiados turnos seguidos**. Se controla en el servidor (no se puede saltar desde la pantalla):
- **Descanso mínimo** entre el fin de un turno y el inicio del siguiente (por defecto **8 h**). Si es menor, cuentan como "encadenados".
- **Máximo de turnos encadenados** permitido (por defecto **2**; el 3.º seguido se **bloquea**).
- El panel **"Disponibles"** ya **filtra** y solo muestra a quien se puede asignar sin romper la regla.
- Parámetros configurables en **Parámetros**: `turno_descanso_min_horas`, `turno_max_consecutivos`.

### 5.2 Relevo forzado (excepción al anti-fatiga)
El **coordinador o administrador** puede asignar a alguien **aunque el anti-fatiga lo bloquee**, indicando un **motivo**. Queda registrado (auditado) como relevo forzado.

### 5.3 Ventana de activación
Un turno **solo puede activarse cuando falta ≤ 2 horas para su inicio** (o si ya inició). Antes de eso debe quedar en **Borrador**. Esto evita, por ejemplo, activar de día el turno de la noche y que la app lo cuente antes de tiempo. (Si el turno no tiene horario, se permite activar.)

### 5.4 Terminación automática
Los turnos no se cierran solos de forma manual: el sistema marca **Terminado** los turnos **Activos** cuya franja [inicio, fin] ya pasó (hora local; soporta cruce de medianoche). Esto evita que un turno viejo siga "activo" y confunda a la app.

### 5.5 Dotación requerida (según el contrato)
Para cada sitio del turno, el sistema puede mostrar la **dotación requerida** (cuántos guardias/supervisores pide el **contrato** de ese sitio) para comparar contra lo asignado. Esto vincula la planeación con lo que el cliente contrató.

### 5.6 Relevo automático (brecha de cobertura)
Si un sitio **debería estar cubierto** (hay turno activo con guardias cuya ventana contiene "ahora") pero **ningún guardia asignado está en posición** (en línea por GPS **y** dentro de la **geocerca** del sitio) pasado el margen, el sistema **abre automáticamente un chat** entre la central (operador/administrador), el **coordinador** del turno y el **supervisor** del sitio para atender la brecha. Al restablecerse la cobertura, la brecha se **cierra** y se avisa en el chat. (Corre cada pocos minutos.)

### 5.7 Gate de sesión en la app móvil
El guardia/supervisor **solo entra a la app si tiene un turno vigente** que cubra la hora; la sesión se cierra al terminar el turno. Así, la app refleja quién está realmente de servicio.

### 5.8 Copiar turno
Un turno se puede **copiar a otra fecha** (nace en Borrador con los mismos guardias y supervisión por sitio). Útil para roles repetitivos. No arrastra sitios que ya fueron cancelados.

### 5.9 Acotamiento por cliente y por usuario
Cada usuario ve los turnos **de su alcance**:
- **Por cliente (multi-dependencia):** un turno es visible para el usuario de un cliente si lo creó un usuario de su cliente o su roster es exclusivamente de sus sitios.
- **Por usuario (rol):** el **mando** (administrador, coordinador, operador) ve y arma todos los turnos de su alcance. El **supervisor** ve **solo los turnos de sus sitios** (donde es supervisor) o los que él creó; el **guardia** solo los turnos en que participa. Así, un supervisor de un sitio ve únicamente su sitio y sus guardias.

## 6. Quién hace qué (roles)

- **Coordinador / Administrador / Operador:** da de alta empresas externas y las asigna a sitios, registra guardias (interno/externo), crea turnos, arma el roster, **activa**, hace **relevo forzado**, copia turnos. Ve todos los turnos de su alcance.
- **Supervisor:** queda asignado por sitio; **ve solo sus sitios y sus guardias**; supervisa la cobertura y atiende las brechas de relevo.
- **Guardia:** es asignado a un sitio (interno o externo); opera desde la app durante su turno. Todos los guardias —internos y externos— usan la app.

## 7. Pantallas

- **Empresas de seguridad (catálogo):** lista de empresas externas; en cada ficha, los **sitios que cubre** (con la marca *Exclusivo*) y sus **guardias**.
- **Guardias:** alta/edición con **tipo de contratación** (Interno/Externo) y **empresa** (si es externo); filtros *Internos* / *Externos* y columna de contratación.
- **Lista de turnos:** folio, fecha, coordinador, tipo, horario, **nº de sitios**, **nº de guardias** y **estado**.
- **Detalle del turno:** encabezado (supervisor, fecha, horario, estado), **roster agrupado por sitio** (supervisor arriba, guardias debajo, con etiqueta 🏠 Interno / 🔶 Externo·empresa), panel **"Disponibles"** (filtrado por anti-fatiga), comparación **Requerido vs Programado** del contrato por sitio, y acciones: Guardar, **Activar**, **Copiar**, **Relevo forzado**.

## 8. Buenas prácticas

- Mantén al día el **catálogo de empresas externas** y sus **sitios asignados**; de ahí depende quién puede entrar a cada sitio.
- Registra cada guardia con su **tipo de contratación** correcto desde el alta; evita tener que corregir el rol después.
- Deja el turno en **Borrador** hasta tener el roster completo; actívalo dentro de la ventana permitida.
- Revisa la **dotación requerida** del contrato por sitio antes de activar.
- Usa el **relevo forzado** solo cuando sea necesario (queda auditado con motivo).
- Mantén el catálogo de **tipos de turno** con horarios correctos (incluye los que cruzan medianoche).

---

*SGS — Manual de uso: Rol de Turnos · v1.1 (guardias internos/externos y empresas externas). Pendiente: agregar imágenes ilustrativas al cierre del ciclo de ajustes.*

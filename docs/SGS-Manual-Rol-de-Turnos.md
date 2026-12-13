# SGS — Manual de uso: Rol de Turnos

**Módulo:** Rol de turnos (Vigilancia en sitio)
**Versión del manual:** 1.0 (estado actual, previo a ajustes) · Diciembre 2026

> Este manual describe cómo funciona hoy el módulo y sus **reglas de negocio**, para que el usuario lo entienda. Se actualizará conforme se apliquen los ajustes acordados y, al final, se le agregarán las **imágenes** ilustrativas.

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
- **Tipo de turno:** catálogo con nombre y horario (p. ej. "Diurno 08:00–20:00"), administrable en **Administración**. Soporta turnos que **cruzan la medianoche**.
- **Estados del turno:**
  - **Borrador:** se está armando; se puede editar libremente.
  - **Activo:** vigente; la app lo reconoce.
  - **Terminado:** su horario ya concluyó (lo marca el sistema automáticamente).
  - **Cerrado:** cerrado administrativamente.

## 3. Flujo de trabajo (paso a paso)

1. **Crear el turno (queda en Borrador).** En *Rol de turnos* se captura: supervisor, fecha, (opcional) sitio, tipo de turno y horario. Al crear, se abre el turno para armarlo.
2. **Armar el roster.** Dentro del turno, se **arrastran** guardias desde el panel **"Disponibles"** hacia cada sitio; los supervisores se colocan como supervisor del sitio. (También por selección.)
3. **Guardar.** Los guardias quedan en el turno por sitio; los supervisores por sitio quedan registrados aparte.
4. **Activar.** Cuando corresponde (ver regla de **ventana de activación**), se pulsa **"Activar turno"** y pasa de Borrador a Activo.
5. **Operación.** Durante la franja, la app del guardia/supervisor opera; el sistema vigila la cobertura.
6. **Cierre.** Al concluir la franja, el turno pasa a **Terminado** automáticamente.

## 4. Reglas de negocio

### 4.1 Anti-fatiga (descanso entre turnos)
Un guardia **no puede encadenar demasiados turnos seguidos**. Se controla en el servidor (no se puede saltar desde la pantalla):
- **Descanso mínimo** entre el fin de un turno y el inicio del siguiente (por defecto **8 h**). Si es menor, cuentan como "encadenados".
- **Máximo de turnos encadenados** permitido (por defecto **2**; el 3.º seguido se **bloquea**).
- El panel **"Disponibles"** ya **filtra** y solo muestra a quien se puede asignar sin romper la regla.
- Parámetros configurables en **Parámetros**: `turno_descanso_min_horas`, `turno_max_consecutivos`.

### 4.2 Relevo forzado (excepción al anti-fatiga)
El **coordinador o administrador** puede asignar a alguien **aunque el anti-fatiga lo bloquee**, indicando un **motivo**. Queda registrado (auditado) como relevo forzado.

### 4.3 Ventana de activación
Un turno **solo puede activarse cuando falta ≤ 2 horas para su inicio** (o si ya inició). Antes de eso debe quedar en **Borrador**. Esto evita, por ejemplo, activar de día el turno de la noche y que la app lo cuente antes de tiempo. (Si el turno no tiene horario, se permite activar.)

### 4.4 Terminación automática
Los turnos no se cierran solos de forma manual: el sistema marca **Terminado** los turnos **Activos** cuya franja [inicio, fin] ya pasó (hora local; soporta cruce de medianoche). Esto evita que un turno viejo siga "activo" y confunda a la app.

### 4.5 Dotación requerida (según el contrato)
Para cada sitio del turno, el sistema puede mostrar la **dotación requerida** (cuántos guardias/supervisores pide el **contrato** de ese sitio) para comparar contra lo asignado. Esto vincula la planeación con lo que el cliente contrató.

### 4.6 Relevo automático (brecha de cobertura)
Si un sitio **debería estar cubierto** (hay turno activo con guardias cuya ventana contiene "ahora") pero **ningún guardia asignado está en posición** (en línea por GPS **y** dentro de la **geocerca** del sitio) pasado el margen, el sistema **abre automáticamente un chat** entre la central (operador/administrador), el **coordinador** del turno y el **supervisor** del sitio para atender la brecha. Al restablecerse la cobertura, la brecha se **cierra** y se avisa en el chat. (Corre cada pocos minutos.)

### 4.7 Gate de sesión en la app móvil
El guardia/supervisor **solo entra a la app si tiene un turno vigente** que cubra la hora; la sesión se cierra al terminar el turno. Así, la app refleja quién está realmente de servicio.

### 4.8 Copiar turno
Un turno se puede **copiar a otra fecha** (nace en Borrador con los mismos guardias y supervisión por sitio). Útil para roles repetitivos. No arrastra sitios que ya fueron cancelados.

### 4.9 Acotamiento por cliente (multi-dependencia)
Cada usuario ve los turnos **de su alcance** (según el acotamiento por cliente del sistema). Un turno es visible para el usuario del cliente si lo creó un usuario de su cliente o su roster es exclusivamente de sus sitios.

## 5. Quién hace qué (roles)

- **Coordinador / Administrador:** crea turnos, arma el roster, **activa**, hace **relevo forzado**, copia turnos.
- **Supervisor:** queda asignado por sitio; supervisa la cobertura y atiende las brechas de relevo.
- **Guardia:** es asignado a un sitio; opera desde la app durante su turno.

## 6. Pantallas

- **Lista de turnos:** folio, fecha, coordinador, tipo, horario, **nº de sitios**, **nº de guardias** y **estado**.
- **Detalle del turno:** encabezado (supervisor, fecha, horario, estado), **roster agrupado por sitio** (supervisor arriba, guardias debajo), panel **"Disponibles"** (filtrado por anti-fatiga), y acciones: Guardar, **Activar**, **Copiar**, **Relevo forzado**.

## 7. Buenas prácticas

- Deja el turno en **Borrador** hasta tener el roster completo; actívalo dentro de la ventana permitida.
- Revisa la **dotación requerida** del contrato por sitio antes de activar.
- Usa el **relevo forzado** solo cuando sea necesario (queda auditado con motivo).
- Mantén el catálogo de **tipos de turno** con horarios correctos (incluye los que cruzan medianoche).

---

*SGS — Manual de uso: Rol de Turnos · v1.0 (estado actual). Pendiente: actualizar con los ajustes acordados y agregar imágenes.*

# Changelog

Todos los cambios notables de este proyecto se documentan en este archivo.

El formato sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/).

## [Unreleased]

### Added
- **La aplicación en inglés, francés y portugués**, además de español. Elige
  el idioma con el selector de la barra superior (o en la pantalla de
  ingreso); se recuerda en tu cuenta. Si nunca eligiste, se usa el idioma de
  tu navegador. Los montos siguen en dólares, con los separadores y el formato
  de fecha de cada idioma. Las alertas y los correos de notificación también
  te llegan en tu idioma.
- **Proyección a futuro** en Escenarios: mira cómo quedaría el saldo de tus
  cuentas dentro de 3, 6, 9 o 12 meses, mes a mes, con un gráfico y una tabla.
  Suma tus movimientos recurrentes en sus fechas y tu promedio de gastos e
  ingresos de los últimos 90 días, y aplica los ajustes del escenario. Avisa
  si el saldo pasaría a negativo y estima cuándo llegarías a cada meta.
- **Selector de tema** Claro / Oscuro / Sistema en la barra superior; la
  elección se recuerda.

### Changed
- **Nueva apariencia "soft UI"**: toda la aplicación tiene un diseño más suave y
  moderno, con modo claro y oscuro, navegación con íconos y un dashboard más
  completo (tira del período, detalle por categoría).
- **Cuentas de usuario propias**: el registro, el inicio de sesión y la
  confirmación por correo ahora funcionan sobre la base de datos del propio
  sistema, sin depender de un servicio externo. Al registrarte recibes un
  correo con un enlace; al abrirlo, tu cuenta queda confirmada y entras
  directamente. Si intentas entrar sin haber confirmado, te reenviamos el
  enlace. Las cuentas creadas antes de este cambio deben registrarse de nuevo.

### Security
- Tras varios intentos fallidos de entrar a una cuenta (o muchos desde un
  mismo lugar), el ingreso se bloquea unos minutos con un aviso claro. Lo
  mismo para registros repetidos.
- El navegador solo ejecuta el código de la propia app (política de seguridad
  de contenido) y la app no puede mostrarse dentro de otro sitio.

### Fixed
- El menú lateral mostraba solo hasta «Escenarios» en pantallas bajas: ahora
  tiene su propio scroll y la sección abierta siempre queda a la vista. Sin
  barra gris: un difuminado indica que hay más enlaces, y la marca, el menú y
  la nota inferior quedan alineados.
- En iPhone, la página de Escenarios ya no se puede arrastrar hacia los lados;
  el selector de 3/6/9/12 meses ocupa una fila completa; el encabezado muestra
  tu avatar en vez del correo cortado y deja más espacio a la organización.
- En iPad horizontal, «Cerrar sesión» ya no se parte en dos líneas.
- En Ingresos y Gastos, si falta una cuenta o una categoría para registrar
  movimientos, el aviso dice exactamente qué falta y lleva a crearlo.
- Volver a importar un extracto con descripciones muy largas ya no duplica
  esos movimientos.

### Added
- **Auditoría**: los propietarios y administradores ven en "Auditoría" quién
  cambió qué y cuándo, con el valor antes y después de cada campo. Se puede
  filtrar por tipo de dato, persona y fechas. Ahora también quedan registradas
  la creación y desactivación de categorías.
- **Modo empresa**: crea una empresa aparte de tus finanzas personales y
  cambia entre ellas con el selector de arriba. Invita a tu equipo por email
  (el enlace vence en 7 días y solo sirve para ese correo) con un rol:
  Propietario, Administrador, Finanzas, Responsable, Empleado o Visor. Cada
  rol ve todo, pero solo puede cambiar lo que le corresponde; los botones que
  no aplican desaparecen y el servidor rechaza igual cualquier intento.
- **Reportes**: elige un período y, si quieres, una cuenta o categoría, y ve
  ingresos, gastos y neto, el reparto por categoría y la evolución mes a mes.
  Descarga los movimientos en CSV (se abre bien en Excel) o imprime el reporte
  / guárdalo como PDF desde el navegador, sin menús en la hoja.
- **Escenarios "qué pasa si"**: recorta o amplía el presupuesto de una
  categoría, suma un gasto extra o un ingreso nuevo y mira al instante cómo
  quedan los estados, la proyección al cierre y las alertas, sin tocar tus
  datos. Guarda el escenario y compáralo después con cómo va el presupuesto hoy.
- **Importar extractos bancarios (CSV)**: sube el archivo de tu banco, revisa
  la vista previa (fechas dd/mm/aaaa o ISO, montos con coma o punto) y confirma.
  Los movimientos ya registrados se marcan como duplicados y no se vuelven a
  cargar; las filas con errores se explican. Con las **reglas de categoría**
  ("si dice netflix → Suscripciones") cada fila llega ya categorizada, y puedes
  cambiarla antes de importar.
- **Movimientos recurrentes**: registra una vez el arriendo, el sueldo o una
  suscripción (semanal, mensual, trimestral o anual) y se generan solos en cada
  fecha. Puedes elegir que se registren sin preguntar o que queden "por
  confirmar", para revisar el monto (útil en facturas variables) u omitirlos.
  Una regla del día 31 cae el último día en los meses más cortos.
- **Metas de ahorro**: crea metas (fondo de emergencia, viaje…) con monto
  objetivo, fecha opcional y prioridad. Registra aportes y retiros; cada meta
  muestra cuánto llevas, cuánto aportar al mes para llegar a tiempo y, al ritmo
  actual, cuándo la cumplirías. Las principales aparecen en el dashboard.
- **Notificaciones**: una campana en la barra superior muestra cuántas alertas
  tienes sin leer. En la bandeja puedes marcarlas como leídas (una o todas) y
  archivarlas. En "Preferencias" eliges qué alertas recibir dentro de la app y
  cuáles también por correo; el correo solo se envía si lo activas.
- **Saldos por cuenta**: cada cuenta muestra cuánto tiene hoy (saldo inicial más
  ingresos, menos gastos, más o menos transferencias). Al abrir una cuenta ves
  todos sus movimientos con el saldo después de cada uno. En las tarjetas de
  crédito se muestran la deuda y el cupo disponible. El dashboard suma el saldo
  de todas tus cuentas.
- **Archivar cuentas**: una cuenta que ya no usas (con saldo $0.00) se puede
  archivar para que no aparezca en los formularios, y restaurar cuando quieras.
- **Editar y eliminar movimientos**: los gastos, ingresos y transferencias se
  pueden corregir directamente desde su lista. Eliminar siempre pide una
  confirmación y cada cambio queda registrado.
- **Editar y eliminar presupuestos**: puedes cambiar el nombre, las fechas, el
  total y el reparto por categoría. Los cambios de monto quedan en el historial.
  Un presupuesto que ya tuvo redistribuciones no se puede eliminar, y la app
  explica por qué.
- **Panel de alertas de presupuesto** en el dashboard: avisa cuando una
  categoría supera un umbral de gasto, cuando la proyección de cierre de mes
  indica que va a excederse, cuando el ritmo de gasto es más rápido de lo
  esperado, o cuando una categoría está muy poco utilizada. Si no hay nada que
  avisar, el panel lo dice explícitamente ("Todo en orden").
- **Panel de recomendaciones** en el dashboard: explica qué se detectó, por
  qué, y qué se podría hacer al respecto — nunca una orden, siempre una
  sugerencia.
- **Redistribución asistida entre categorías**: cuando el sistema detecta que
  una categoría está en riesgo y otra tiene margen disponible, ofrece mover un
  monto sugerido entre ambas. El dinero **nunca se mueve solo**: requiere que
  la persona confirme explícitamente la acción en dos pasos, y cada
  redistribución aplicada queda registrada en un historial de auditoría.
- **Alertas automáticas en segundo plano**: además de calcularse cada vez que
  se abre el dashboard, las alertas de presupuesto ahora se revisan solas
  una vez al día y quedan guardadas — no hace falta abrir la app para que el
  sistema detecte que una categoría entró en riesgo, y cada persona de la
  organización recibe una notificación in-app la primera vez que ocurre (no
  se repite si la situación no cambió).

### Fixed
- Los montos negativos se muestran como `-$300.00` (antes `$-300.00`).
- Con el tema oscuro guardado, recargar la página ya no produce un error de
  carga en el botón de tema.
- **Redistribución sugerida que sí resuelve el riesgo**: el monto que propone
  el sistema ahora es el necesario para que la categoría salga de riesgo en un
  solo paso (antes, tras aplicarlo, la categoría seguía en riesgo y aparecía
  una nueva sugerencia). Además, nunca propone quitarle tanto a la categoría
  donante que ella misma quede en riesgo.
- **Porcentajes coherentes con el estado**: una categoría al 84.99% ya no se
  muestra como "85%" (el umbral de riesgo) cuando en realidad no está en
  riesgo.
- Los tests de integración que verifican el proyecto contra la base de datos
  real (Supabase) ahora se ejecutan correctamente al correr la suite
  completa — antes fallaban por un problema de configuración y nunca llegaban
  a probar la conexión real.
- **Redistribución entre categorías más segura**: la validación del monto a
  mover ahora considera lo que la categoría donante ya gastó, no solo lo que
  tenía asignado. Antes era posible mover más dinero del que en realidad
  quedaba disponible si alguien registraba un gasto justo antes de confirmar
  la redistribución.

# Entre Estrellas — Entre Cielos 2026

Aplicación para el sorteo de la fiesta de fin de año: simulacro, ronda 1 (cinco regalos + raspadita), ronda 2 (ruleta) y panel de administración.

## Requisitos
- Node.js 20+
- Proyecto Supabase con Postgres
- Alojamiento web (por ejemplo Vercel)

## Primeros pasos
1. Copiar `.env.example` a `.env` y completar la URL y clave pública de Supabase (**nunca** subir la `service_role` ni otra clave secreta).
2. Ejecutar el archivo `supabase/schema.sql` en Supabase > SQL Editor. **Antes de hacerlo**, cambiar `CAMBIAR_PIN_ADMIN` por un PIN privado y fuerte. No publicar ese PIN.
3. Ejecutar `npm install`, `npm run test`, `npm run dev`.
4. Cargar premios desde el panel **Administración** con el PIN configurado.
5. Vercel: importar el repositorio; framework Vite; añadir `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` a las variables de entorno.

## Reglas
- Modo **simulacro** por defecto. La simulación no usa ni reserva premios oficiales.
- Al iniciar ronda 1 se mantiene el registro; se descartan los intentos de simulacro.
- El número de celular normalizado es único. La base de datos permite a cada teléfono participar **una vez por ronda**.
- El sorteo se asigna en el servidor con una transacción de Postgres; cada premio es una fila con un código único `EC-0001`, `EC-0002`... y solo se puede asignar una vez.
- La ronda 2 solo está habilitada para quienes jugaron ronda 1. Se construyen tantos lugares como participantes de ronda 1, mezclando premios disponibles y casillas “Seguí participando”. Los lugares se consumen uno a uno.
- El panel muestra columna **Premio 1** y **Premio 2**, y exporta un CSV compatible con Excel. No se gestionan retiros.

## Estado del proyecto
Base inicial del proyecto: **no está publicada ni conectada** hasta configurar Supabase y Vercel. Hay que verificar la concurrencia bajo carga real antes del evento. La animación visual de raspado y giro de ruleta aún es básica; se mejorará después de validar la lógica y la conexión.

## Seguridad y privacidad
El registro por celular no implica verificación de titularidad (decisión de evento interno). Para proteger datos personales, las lecturas de registros se limitan al panel mediante funciones administrativas, en vez de habilitar lectura pública de las tablas.

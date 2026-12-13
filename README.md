# 📅 Reservas y turnos online

Demo de un **sistema de reservas de citas** para clínicas, centros de fisioterapia, gimnasios, peluquerías o cualquier negocio que trabaje con cita previa.

**👉 Demo en directo:** https://ernestobalmaseda95-star.github.io/reservas-turnos/

## Qué hace

- **Reserva para el cliente en 3 pasos:** servicio y profesional → día y hora libre → datos de contacto.
- **Cálculo de huecos libres** según el horario del negocio, la duración de cada servicio y las citas ya ocupadas de cada profesional (sin solapamientos).
- **Agenda semanal** para el negocio: citas por día, marcar como atendida o cancelada, ingresos previstos de la semana.
- **Ajustes:** nombre, horario de apertura, días de cierre y catálogo de servicios con duración y precio.

## Tecnología

- React 19 + Vite
- Lógica de disponibilidad en una función pura (`huecosLibres`) fácil de llevar al servidor
- Datos en `localStorage` para la demo. En un proyecto real: API + PostgreSQL, avisos por email o WhatsApp y pago online.

## Probarlo en local

```bash
npm install
npm run dev
```

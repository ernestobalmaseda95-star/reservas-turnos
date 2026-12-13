import { useEffect, useMemo, useState } from 'react'

// Demo de reservas de citas (clínica, gimnasio, peluquería...).
// Los datos viven en localStorage; en un proyecto real irían a una API con PostgreSQL.

const CLAVE = 'reservas-turnos-v1'

const CONFIG_INICIAL = {
  negocio: 'Centro Bienestar',
  apertura: '09:00',
  cierre: '19:00',
  diasCerrado: [0], // domingo
  servicios: [
    { id: 's1', nombre: 'Fisioterapia', minutos: 45, precio: 40 },
    { id: 's2', nombre: 'Masaje relajante', minutos: 60, precio: 50 },
    { id: 's3', nombre: 'Primera consulta', minutos: 30, precio: 25 },
  ],
  profesionales: [
    { id: 'p1', nombre: 'Laura', servicios: ['s1', 's3'] },
    { id: 'p2', nombre: 'Javier', servicios: ['s1', 's2'] },
  ],
}

const aMin = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m }
const aHora = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`
const fechaISO = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const fechaLarga = (iso) => new Date(iso + 'T12:00').toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })
const euros = (n) => n.toLocaleString('es-ES', { style: 'currency', currency: 'EUR' })

function cargar() {
  try {
    const d = JSON.parse(localStorage.getItem(CLAVE))
    if (d?.config && d?.citas) return d
  } catch { /* datos corruptos: se regeneran */ }
  return semilla()
}

function semilla() {
  const config = structuredClone(CONFIG_INICIAL)
  const citas = []
  const nombres = ['Pedro S.', 'Lucía M.', 'Andrés T.', 'Elena R.', 'Sofía P.', 'Raúl G.']
  const hoy = new Date()
  for (let i = 0; i < 9; i++) {
    const d = new Date(hoy)
    d.setDate(hoy.getDate() + (i % 5))
    if (config.diasCerrado.includes(d.getDay())) continue
    const p = config.profesionales[i % 2]
    const s = config.servicios.find((x) => x.id === p.servicios[i % p.servicios.length])
    citas.push({
      id: crypto.randomUUID(),
      fecha: fechaISO(d),
      inicio: aMin('09:00') + ((i * 90) % 480),
      servicio: s.id,
      profesional: p.id,
      cliente: nombres[i % nombres.length],
      telefono: '600 000 00' + i,
      estado: 'confirmada',
    })
  }
  return { config, citas }
}

// Huecos libres de un profesional para un servicio en un día, cada 15 minutos.
export function huecosLibres({ config, citas }, fecha, servicioId, profesionalId) {
  const servicio = config.servicios.find((s) => s.id === servicioId)
  if (!servicio) return []
  const dia = new Date(fecha + 'T12:00').getDay()
  if (config.diasCerrado.includes(dia)) return []
  const ocupadas = citas
    .filter((c) => c.fecha === fecha && c.profesional === profesionalId && c.estado !== 'cancelada')
    .map((c) => [c.inicio, c.inicio + config.servicios.find((s) => s.id === c.servicio).minutos])
  const ahora = new Date()
  const esHoy = fecha === fechaISO(ahora)
  const minAhora = ahora.getHours() * 60 + ahora.getMinutes()
  const libres = []
  for (let t = aMin(config.apertura); t + servicio.minutos <= aMin(config.cierre); t += 15) {
    if (esHoy && t <= minAhora) continue
    const choca = ocupadas.some(([a, b]) => t < b && t + servicio.minutos > a)
    if (!choca) libres.push(t)
  }
  return libres
}

export default function App() {
  const [datos, setDatos] = useState(cargar)
  const [vista, setVista] = useState('reservar')
  useEffect(() => localStorage.setItem(CLAVE, JSON.stringify(datos)), [datos])

  return (
    <>
      <header className="app">
        <div>
          <h1>📅 {datos.config.negocio}</h1>
          <p>Demo · reservas online con agenda y panel de gestión</p>
        </div>
        <nav className="pestanas">
          {[['reservar', 'Reservar cita'], ['agenda', 'Agenda'], ['ajustes', 'Ajustes']].map(([id, txt]) => (
            <button key={id} aria-pressed={vista === id} onClick={() => setVista(id)}>{txt}</button>
          ))}
        </nav>
      </header>
      {vista === 'reservar' && <Reservar datos={datos} setDatos={setDatos} />}
      {vista === 'agenda' && <Agenda datos={datos} setDatos={setDatos} />}
      {vista === 'ajustes' && <Ajustes datos={datos} setDatos={setDatos} />}
      <footer className="app">
        Proyecto de demostración · React + Vite · Datos guardados solo en este navegador ·{' '}
        <button className="btn" onClick={() => confirm('¿Volver a los datos de ejemplo?') && setDatos(semilla())}>Reiniciar demo</button>
      </footer>
    </>
  )
}

function Reservar({ datos, setDatos }) {
  const { config } = datos
  const proximos = useMemo(() => {
    const out = []
    const d = new Date()
    while (out.length < 10) {
      if (!config.diasCerrado.includes(d.getDay())) out.push(fechaISO(d))
      d.setDate(d.getDate() + 1)
    }
    return out
  }, [config.diasCerrado])

  const [servicio, setServicio] = useState(config.servicios[0]?.id)
  const opciones = config.profesionales.filter((p) => p.servicios.includes(servicio))
  const [profesional, setProfesional] = useState(opciones[0]?.id)
  const [fecha, setFecha] = useState(proximos[0])
  const [hora, setHora] = useState(null)
  const [cliente, setCliente] = useState({ nombre: '', telefono: '' })
  const [hecho, setHecho] = useState(null)

  useEffect(() => {
    if (!opciones.some((p) => p.id === profesional)) setProfesional(opciones[0]?.id)
  }, [servicio]) // eslint-disable-line react-hooks/exhaustive-deps

  const libres = huecosLibres(datos, fecha, servicio, profesional)
  const srv = config.servicios.find((s) => s.id === servicio)

  const confirmar = (e) => {
    e.preventDefault()
    if (hora == null || !cliente.nombre.trim() || cliente.telefono.replace(/\D/g, '').length < 9) return
    const cita = { id: crypto.randomUUID(), fecha, inicio: hora, servicio, profesional, cliente: cliente.nombre.trim(), telefono: cliente.telefono.trim(), estado: 'confirmada' }
    setDatos((d) => ({ ...d, citas: [...d.citas, cita] }))
    setHecho(cita)
    setHora(null)
    setCliente({ nombre: '', telefono: '' })
  }

  if (hecho) {
    const p = config.profesionales.find((x) => x.id === hecho.profesional)
    return (
      <section className="tarjeta" style={{ textAlign: 'center' }}>
        <p className="cifra">✅ ¡Cita reservada!</p>
        <p>{config.servicios.find((s) => s.id === hecho.servicio).nombre} con {p.nombre}</p>
        <p><strong>{fechaLarga(hecho.fecha)} a las {aHora(hecho.inicio)}</strong></p>
        <p className="gris">En un proyecto real aquí se enviaría la confirmación por email o WhatsApp.</p>
        <button className="btn pri" onClick={() => setHecho(null)}>Reservar otra cita</button>
      </section>
    )
  }

  return (
    <form className="rejilla" onSubmit={confirmar}>
      <section className="tarjeta">
        <h2>1. Servicio y profesional</h2>
        <div style={{ display: 'grid', gap: 8 }}>
          {config.servicios.map((s) => (
            <button type="button" key={s.id} className={`btn ${servicio === s.id ? 'pri' : ''}`} onClick={() => { setServicio(s.id); setHora(null) }} style={{ textAlign: 'left' }}>
              <strong>{s.nombre}</strong> · {s.minutos} min · {euros(s.precio)}
            </button>
          ))}
        </div>
        <p />
        <label>Profesional
          <select value={profesional ?? ''} onChange={(e) => { setProfesional(e.target.value); setHora(null) }}>
            {opciones.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
          </select>
        </label>
      </section>

      <section className="tarjeta">
        <h2>2. Día y hora</h2>
        <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 6 }}>
          {proximos.map((f) => {
            const d = new Date(f + 'T12:00')
            return (
              <button type="button" key={f} className={`btn ${f === fecha ? 'pri' : ''}`} onClick={() => { setFecha(f); setHora(null) }} style={{ minWidth: 62 }}>
                <div style={{ fontSize: '.75rem' }}>{d.toLocaleDateString('es-ES', { weekday: 'short' })}</div>
                <strong>{d.getDate()}</strong>
              </button>
            )
          })}
        </div>
        <p className="gris">{fechaLarga(fecha)}</p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(70px, 1fr))', gap: 6 }}>
          {libres.map((t) => (
            <button type="button" key={t} className={`btn ${hora === t ? 'pri' : ''}`} onClick={() => setHora(t)}>{aHora(t)}</button>
          ))}
        </div>
        {!libres.length && <p className="aviso mal">No quedan huecos este día. Prueba con otro.</p>}
      </section>

      <section className="tarjeta">
        <h2>3. Tus datos</h2>
        <label>Nombre<input value={cliente.nombre} onChange={(e) => setCliente({ ...cliente, nombre: e.target.value })} required /></label>
        <p />
        <label>Teléfono<input type="tel" value={cliente.telefono} onChange={(e) => setCliente({ ...cliente, telefono: e.target.value })} required placeholder="600 123 456" /></label>
        <p className="gris">
          {hora != null ? <>Resumen: <strong>{srv?.nombre}</strong>, {fechaLarga(fecha)} a las <strong>{aHora(hora)}</strong> · {euros(srv?.precio ?? 0)}</> : 'Elige una hora para continuar.'}
        </p>
        <button className="btn pri grande" disabled={hora == null}>Confirmar reserva</button>
      </section>
    </form>
  )
}

function Agenda({ datos, setDatos }) {
  const { config, citas } = datos
  const [lunes, setLunes] = useState(() => {
    // Lunes de esta semana; en domingo se muestra ya la semana que empieza mañana.
    const d = new Date()
    d.setDate(d.getDate() + (d.getDay() === 0 ? 1 : 1 - d.getDay()))
    return d
  })
  const dias = Array.from({ length: 7 }, (_, i) => { const d = new Date(lunes); d.setDate(lunes.getDate() + i); return fechaISO(d) })
  const mover = (n) => setLunes((l) => { const d = new Date(l); d.setDate(l.getDate() + n * 7); return d })
  const cambiarEstado = (id, estado) => setDatos((d) => ({ ...d, citas: d.citas.map((c) => (c.id === id ? { ...c, estado } : c)) }))

  const semana = citas.filter((c) => dias.includes(c.fecha))
  const ingresos = semana.filter((c) => c.estado !== 'cancelada').reduce((s, c) => s + config.servicios.find((x) => x.id === c.servicio).precio, 0)

  return (
    <>
      <div className="rejilla">
        <section className="tarjeta"><p className="gris">Citas esta semana</p><p className="cifra">{semana.filter((c) => c.estado !== 'cancelada').length}</p></section>
        <section className="tarjeta"><p className="gris">Ingresos previstos</p><p className="cifra">{euros(ingresos)}</p></section>
        <section className="tarjeta"><p className="gris">Canceladas</p><p className="cifra">{semana.filter((c) => c.estado === 'cancelada').length}</p></section>
      </div>
      <section className="tarjeta">
        <div className="fila" style={{ alignItems: 'center' }}>
          <h2 style={{ margin: 0 }}>Semana del {new Date(dias[0] + 'T12:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })}</h2>
          <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
            <button className="btn" onClick={() => mover(-1)}>← Anterior</button>
            <button className="btn" onClick={() => mover(1)}>Siguiente →</button>
          </div>
        </div>
        <div className="tabla">
          <table>
            <thead><tr><th>Día</th><th>Hora</th><th>Cliente</th><th>Servicio</th><th>Profesional</th><th>Estado</th><th></th></tr></thead>
            <tbody>
              {semana.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.inicio - b.inicio).map((c) => (
                <tr key={c.id} style={{ opacity: c.estado === 'cancelada' ? 0.55 : 1 }}>
                  <td>{new Date(c.fecha + 'T12:00').toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric' })}</td>
                  <td>{aHora(c.inicio)}</td>
                  <td>{c.cliente}<div className="gris">{c.telefono}</div></td>
                  <td>{config.servicios.find((s) => s.id === c.servicio)?.nombre}</td>
                  <td>{config.profesionales.find((p) => p.id === c.profesional)?.nombre}</td>
                  <td><span className={`chip ${c.estado === 'cancelada' ? 'mal' : c.estado === 'atendida' ? 'ok' : 'neutro'}`}>{c.estado}</span></td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    {c.estado === 'confirmada' && <>
                      <button className="btn" onClick={() => cambiarEstado(c.id, 'atendida')}>Atendida</button>{' '}
                      <button className="btn" onClick={() => cambiarEstado(c.id, 'cancelada')}>Cancelar</button>
                    </>}
                  </td>
                </tr>
              ))}
              {!semana.length && <tr><td colSpan="7" className="gris">No hay citas esta semana.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </>
  )
}

function Ajustes({ datos, setDatos }) {
  const { config } = datos
  const [srv, setSrv] = useState({ nombre: '', minutos: 30, precio: 30 })
  const set = (cambios) => setDatos((d) => ({ ...d, config: { ...d.config, ...cambios } }))
  const nombresDias = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']

  const anadir = (e) => {
    e.preventDefault()
    if (!srv.nombre.trim()) return
    const nuevo = { id: crypto.randomUUID(), nombre: srv.nombre.trim(), minutos: Number(srv.minutos), precio: Number(srv.precio) }
    set({ servicios: [...config.servicios, nuevo], profesionales: config.profesionales.map((p) => ({ ...p, servicios: [...p.servicios, nuevo.id] })) })
    setSrv({ nombre: '', minutos: 30, precio: 30 })
  }

  return (
    <div className="rejilla">
      <section className="tarjeta">
        <h2>Negocio y horario</h2>
        <label>Nombre del negocio<input value={config.negocio} onChange={(e) => set({ negocio: e.target.value })} /></label>
        <div className="fila">
          <label>Apertura<input type="time" step="900" value={config.apertura} onChange={(e) => set({ apertura: e.target.value })} /></label>
          <label>Cierre<input type="time" step="900" value={config.cierre} onChange={(e) => set({ cierre: e.target.value })} /></label>
        </div>
        <p className="gris">Días cerrado</p>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {nombresDias.map((n, i) => (
            <button key={n} className={`btn ${config.diasCerrado.includes(i) ? 'pri' : ''}`}
              onClick={() => set({ diasCerrado: config.diasCerrado.includes(i) ? config.diasCerrado.filter((x) => x !== i) : [...config.diasCerrado, i] })}>{n}</button>
          ))}
        </div>
      </section>
      <form className="tarjeta" onSubmit={anadir}>
        <h2>Servicios</h2>
        <table>
          <tbody>
            {config.servicios.map((s) => <tr key={s.id}><td>{s.nombre}</td><td>{s.minutos} min</td><td>{euros(s.precio)}</td></tr>)}
          </tbody>
        </table>
        <p />
        <div className="fila">
          <label>Nuevo servicio<input value={srv.nombre} onChange={(e) => setSrv({ ...srv, nombre: e.target.value })} /></label>
          <label>Minutos<input type="number" min="15" step="15" value={srv.minutos} onChange={(e) => setSrv({ ...srv, minutos: e.target.value })} /></label>
          <label>Precio €<input type="number" min="0" value={srv.precio} onChange={(e) => setSrv({ ...srv, precio: e.target.value })} /></label>
        </div>
        <p><button className="btn pri">Añadir servicio</button></p>
      </form>
    </div>
  )
}

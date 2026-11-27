<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="csrf-token" content="{{ csrf_token() }}">
  <title>Ficha de Reserva - {{ $reserva->id}}</title>

  <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet">
  <link href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.css" rel="stylesheet">
  <link rel="stylesheet" href="/css/admin_edit.css">

  <style>
    :root {
      --brand-primary: #753724;
      --brand-dark: #251508;
      --brand-muted: #6b4f3a;
      --surface-bg: #f8f5f2;
      --card-bg: #ffffff;
      --tile-bg: #faf7f5;
      --border-soft: rgba(117, 55, 36, 0.12);
    }

    body {
      background-color: var(--surface-bg);
      color: var(--brand-dark);
      font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
      letter-spacing: 0.01rem;
      min-height: 100vh;
    }

    .reserva-card {
      background-color: var(--card-bg);
      border: 1px solid var(--border-soft);
      border-radius: 1.25rem;
      overflow: hidden;
      box-shadow: 0 12px 32px rgba(37, 21, 8, 0.08);
    }

    .reserva-header {
      background: linear-gradient(135deg, var(--brand-primary) 0%, #592819 100%);
      color: #ffffff;
      padding: 1.75rem 1.5rem;
    }

    .reserva-header h1 {
      font-size: clamp(1.35rem, 3vw, 1.75rem);
      font-weight: 700;
      margin: 0;
    }

    .info-tile {
      background-color: var(--tile-bg);
      border: 1px solid var(--border-soft);
      border-radius: 0.85rem;
      padding: 0.9rem 1rem;
      height: 100%;
      transition: transform 0.15s ease;
    }

    .info-label {
      font-size: 0.75rem;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: var(--brand-muted);
      font-weight: 600;
      margin-bottom: 0.25rem;
      display: flex;
      align-items: center;
      gap: 0.4rem;
    }

    .info-value {
      font-size: 1.05rem;
      font-weight: 600;
      color: var(--brand-dark);
      margin: 0;
      word-break: break-word;
    }

    .observaciones-box {
      background-color: var(--tile-bg);
      border-left: 4px solid var(--brand-primary);
      border-radius: 0.5rem;
      padding: 1rem 1.15rem;
      font-size: 0.95rem;
      line-height: 1.55;
    }

    @media print {
      body {
        background-color: #ffffff;
      }
      .reserva-card {
        box-shadow: none;
        border: 1px solid #ddd;
      }
      .no-print {
        display: none !important;
      }
    }
  </style>
</head>
<body class="d-flex align-items-center py-4 py-md-5">

  <div class="container">
    <div class="row justify-content-center">
      <div class="col-12 col-sm-10 col-md-8 col-lg-6">

        <div class="reserva-card">
          {{-- Encabezado --}}
          <div class="reserva-header text-center">
            <span class="badge bg-white bg-opacity-25 text-white rounded-pill px-3 py-2 mb-2 fw-semibold">
              <i class="bi bi-bookmark-check me-1"></i> Ficha de Reserva
            </span>
            <h1>Detalles de la Reserva</h1>
          </div>

          {{-- Cuerpo --}}
          <div class="p-4 p-md-4">
              
            {{-- Cliente destacado --}}
            <div class="mb-4 pb-3 border-bottom">
              <div class="info-label">
                <i class="bi bi-person-fill"></i> Nombre del Cliente
              </div>
              <p class="fs-4 fw-bold mb-0">{{ $reserva->name }}</p>
            </div>

            {{-- Cuadrícula de datos principales --}}
            <div class="row g-3 mb-4">
              <div class="col-6">
                <div class="info-tile">
                  <div class="info-label">
                    <i class="bi bi-calendar-event"></i> Fecha
                  </div>
                  <p class="info-value">
                    {{ \Carbon\Carbon::parse($reserva->reservation_date)->format('d/m/Y') }}
                  </p>
                </div>
              </div>

              <div class="col-6">
                <div class="info-tile">
                  <div class="info-label">
                    <i class="bi bi-clock"></i> Hora
                  </div>
                  <p class="info-value">
                    {{ \Carbon\Carbon::parse($reserva->reservation_time)->format('H:i') }}
                  </p>
                </div>
              </div>

              <div class="col-6">
                <div class="info-tile">
                  <div class="info-label">
                    <i class="bi bi-people-fill"></i> Comensales
                  </div>
                  <p class="info-value">{{ $reserva->guests }} personas</p>
                </div>
              </div>

              <div class="col-6">
                <div class="info-tile">
                  <div class="info-label">
                    <i class="bi bi-cup-hot-fill"></i> Servicio
                  </div>
                  {{-- Ajusta "service" al nombre real de tu columna --}}
                  <p class="info-value">{{ $reserva->service ?? 'No especificado' }}</p>
                </div>
              </div>
            </div>

            {{-- Observaciones --}}
            <div>
              <div class="info-label mb-2">
                <i class="bi bi-chat-left-text-fill"></i> Observaciones
              </div>
              <div class="observaciones-box">
                @if(!empty($reserva->observation))
                  {!! nl2br(e($reserva->observation)) !!}
                @else
                  <span class="text-muted fst-italic">Sin observaciones adicionales.</span>
                @endif
              </div>
            </div>

          </div>

          {{-- Pie con acción de impresión --}}
          <div class="px-4 py-3 bg-light border-top d-flex justify-content-between align-items-center no-print">
            <small class="text-muted">ID #{{ $reserva->id ?? '---' }}</small>
            <button type="button" onclick="window.print()" class="btn btn-sm btn-outline-secondary rounded-pill px-3">
              <i class="bi bi-printer me-1"></i> Imprimir
            </button>
          </div>
        </div>

      </div>
    </div>
  </div>

  <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js"></script>
</body>
</html>
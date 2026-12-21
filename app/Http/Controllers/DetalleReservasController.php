<?php

namespace App\Http\Controllers;

use App\Models\DetalleReservas;
use App\Models\Reserva;
use Illuminate\Http\Request;
use App\Models\User;
use App\Models\Mesa;
use Illuminate\Support\Facades\Auth;
use Illuminate\Http\RedirectResponse;
use Carbon\Carbon;
use DB;

class DetalleReservasController extends Controller
{
    /**
     * Display a listing of the resource.
     */
    public function index()
    {
     if (Auth::user()->role !== 'admin') {
                return view('welcome');
            }
        $reservas = DetalleReservas::all();        
        return view('admin_show_mesas')->with(['reserva' => $reservas]);
    }

    /**
     * Show the form for creating a new resource.
     */
    public function create()
    {
        //
    }


          private function normalizarHora(string $hora): string
{
    $hora = trim($hora);

    if (preg_match('/^\d{2}:\d{2}$/', $hora)) {
        return $hora . ':00';
    }

    if (preg_match('/^\d{2}:\d{2}:\d{2}$/', $hora)) {
        return $hora;
    }

    return Carbon::parse($hora)->format('H:i:s');
}

/**
 * Valida dentro de una transacción que las mesas no estén ocupadas manualmente,
 * ni en una zona bloqueada, ni bloqueadas individualmente o reservadas en ese rango.
 * Devuelve un mensaje de error o null si están libres.
 */
private function validarDisponibilidadMesas(array $mesasIds, string $fecha, string $horaInicio, string $horaFin): ?string
{
    $mesasIds = array_values(array_unique(array_map('intval', $mesasIds)));

    // Bloquea las filas durante la transacción para evitar asignaciones simultáneas
    $mesas = Mesa::whereIn('id', $mesasIds)->lockForUpdate()->get()->keyBy('id');

    if ($mesas->count() !== count($mesasIds)) {
        return 'Una o más mesas seleccionadas no existen.';
    }

    // 1. Estado manual en tabla mesas (ocupada / bloqueada)
    $noDisponiblesManual = $mesas->filter(fn($m) => in_array($m->status, ['ocupada', 'bloqueada'], true));
    if ($noDisponiblesManual->isNotEmpty()) {
        $detalle = $noDisponiblesManual
            ->map(fn($m) => "Mesa {$m->number} ({$m->status})")
            ->implode(', ');

        return "No se puede asignar: {$detalle}.";
    }

    // 2. Bloqueo de zona activo en el rango [horaInicio, horaFin)
    $zonas = $mesas->pluck('zone')->filter()->unique()->values();
    if ($zonas->isNotEmpty()) {
        $mapaMesaZona = Mesa::whereIn('zone', $zonas)->pluck('zone', 'id');

        $bloqueoZona = DetalleReservas::whereIn('id_mesa', $mapaMesaZona->keys())
            ->where('reservation_date', $fecha)
            ->where('state_atention', 'ZONA BLOQUEADA')
            ->where('reservation_time', '<', $horaFin)
            ->where('reservation_out', '>', $horaInicio)
            ->lockForUpdate()
            ->first();

        if ($bloqueoZona) {
            $zonaAfectada = strtoupper($mapaMesaZona[$bloqueoZona->id_mesa] ?? '');
            $ini = substr($bloqueoZona->reservation_time, 0, 5);
            $fin = substr($bloqueoZona->reservation_out, 0, 5);

            return "No se puede asignar: la zona {$zonaAfectada} está bloqueada de {$ini} a {$fin} ({$bloqueoZona->name}).";
        }
    }

    // 3. Bloqueo individual o reserva existente en cualquiera de las mesas en ese rango
    $conflictos = DetalleReservas::whereIn('id_mesa', $mesasIds)
        ->where('reservation_date', $fecha)
        ->where('reservation_time', '<', $horaFin)
        ->where('reservation_out', '>', $horaInicio)
        ->lockForUpdate()
        ->get();

    if ($conflictos->isNotEmpty()) {
        $detalle = $conflictos->map(function ($c) use ($mesas) {
            $numeroMesa = $mesas[$c->id_mesa]->number ?? "#{$c->id_mesa}";
            $ini = substr($c->reservation_time, 0, 5);
            $fin = substr($c->reservation_out, 0, 5);

            if ($c->state_mesa === 'bloqueada' || $c->name === 'mesa_bloqueada') {
                return "Mesa {$numeroMesa} (bloqueada individualmente de {$ini} a {$fin})";
            }

            return "Mesa {$numeroMesa} (reservada por {$c->name} de {$ini} a {$fin})";
        })->implode(', ');

        return "Conflicto de horario: {$detalle}.";
    }

    return null;
}
    /**
     * Store a newly created resource in storage.
     */
    public function store(Request $request)
    {
         if (Auth::user()->role !== 'admin') {
        return response()->json(['error' => 'No autorizado.'], 403);
    }

    $request->validate([
        'id_mesa'          => 'required|integer|exists:mesas,id',
        'id_reserva'       => 'required',
        'name'             => 'required|string|max:255',
        'comensales'       => 'required|integer|min:1',
        'ninos'            => 'nullable|integer|min:0',
        'service'          => 'nullable|string',
        'reservation_date' => 'required|date',
        'reservation_time' => 'required|string',
        'reservation_out'  => 'required|string',
    ]);

    $horaInicio = $this->normalizarHora($request->reservation_time);
    $horaFin    = $this->normalizarHora($request->reservation_out);

    if ($horaFin <= $horaInicio) {
        return response()->json(['error' => 'La hora de fin debe ser mayor a la hora de inicio.'], 422);
    }

    return DB::transaction(function () use ($request, $horaInicio, $horaFin) {
        $errorConflicto = $this->validarDisponibilidadMesas(
            [(int) $request->id_mesa],
            $request->reservation_date,
            $horaInicio,
            $horaFin
        );

        if ($errorConflicto !== null) {
            return response()->json(['error' => $errorConflicto], 422);
        }

        DetalleReservas::create([
            'id_mesa'          => $request->id_mesa,
            'id_reserva'       => $request->id_reserva,
            'name'             => $request->name,
            'comensales'       => $request->comensales,
            'ninos'            => $request->ninos ?? 0,
            'service'          => $request->service ?? 'General',
            'reservation_date' => $request->reservation_date,
            'reservation_time' => $horaInicio,
            'reservation_out'  => $horaFin,
            'state_atention'   => $request->state_atention ?? 'Pendiente',
            'state_mesa'       => $request->state_mesa ?? 'reservada',
            'state_asignation' => 'asignado',
            'id_admin'         => Auth::user()->email,
        ]);

        return response()->json(['message' => 'Reserva asignada correctamente.'], 201);
    });
    }

    public function mostrar_reservas_mesas()
    {
            if (Auth::user()->role !== 'admin') {
                return view('welcome');
            }

            
    } 

    /**
     * Display the specified resource.
     */
    public function show(DetalleReservas $detalleReservas)
    {
         if (Auth::user()->role !== 'admin') {
                return view('welcome');
            }
         $fecha = $request->input('reservation_date');
         $reservas = Reserva::all()->where('reservation_date', '=' , $fecha); 
        return view('admin_show_mesas', compact('reservas'));
    }

    /**
     * Show the form for editing the specified resource.
     */
    public function edit(DetalleReservas $detalleReservas)
    {
        //
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, DetalleReservas $detalleReservas)
    {
        //
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(DetalleReservas $detalleReservas)
    {
        //
    }

  public function destroy_detalle_reserva($id_reserva)
    {
    $eliminados = DetalleReservas::where('id_reserva', $id_reserva)->delete();

    if ($eliminados === 0) {
        return response()->json(['error' => 'No se encontró la reserva asignada.'], 404);
    }

    return response()->json([
        'message' => "Se liberaron {$eliminados} mesa(s) de la reserva #{$id_reserva}."
    ]);
    }

public function guardarDetalleReserva_multimesa(Request $request){
   if (!Auth::check() || Auth::user()->role !== 'admin') {
        return response()->json([
            'error' => 'No autorizado.'
        ], 403);
    }
    $request->validate([
        'id_mesas'         => 'required|array|min:1',
        'id_mesas.*'       => 'integer|exists:mesas,id',
        'id_reserva'       => 'required',
        'name'             => 'required|string|max:255',
        'comensales'       => 'required|integer|min:1',
        'ninos'            => 'nullable|integer|min:0',
        'service'          => 'nullable|string',
        'reservation_date' => 'required|date',
        'reservation_time' => 'required|string',
        'reservation_out'  => 'required|string',
    ]);

    $mesasIds   = $request->id_mesas;
    $horaInicio = $this->normalizarHora($request->reservation_time);
    $horaFin    = $this->normalizarHora($request->reservation_out);

    if ($horaFin <= $horaInicio) {
        return response()->json(['error' => 'La hora de fin debe ser mayor a la hora de inicio.'], 422);
    }

    return DB::transaction(function () use ($request, $mesasIds, $horaInicio, $horaFin) {
        $errorConflicto = $this->validarDisponibilidadMesas(
            $mesasIds,
            $request->reservation_date,
            $horaInicio,
            $horaFin
        );

        if ($errorConflicto !== null) {
            return response()->json(['error' => $errorConflicto], 422);
        }

        foreach ($mesasIds as $mesaId) {
            DetalleReservas::create([
                'id_mesa'          => $mesaId,
                'id_reserva'       => $request->id_reserva,
                'name'             => $request->name,
                'comensales'       => $request->comensales,
                'ninos'            => $request->ninos ?? 0,
                'service'          => $request->service ?? 'General',
                'reservation_date' => $request->reservation_date,
                'reservation_time' => $horaInicio,
                'reservation_out'  => $horaFin,
                'state_atention'   => $request->state_atention ?? 'Reserva Multimesa',
                'state_mesa'       => $request->state_mesa ?? 'reservada',
                'state_asignation' => 'asignado',
                'id_admin'         => Auth::user()->email,
            ]);
        }

        return response()->json([
            'message' => 'Reserva asignada correctamente a ' . count($mesasIds) . ' mesas.'
        ], 201);
    });

}}

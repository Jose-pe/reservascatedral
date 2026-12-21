<?php

namespace App\Http\Controllers;

use App\Models\Mesa;
use App\Models\Reserva;
use App\Models\DetalleReservas;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Auth;
use Carbon\Carbon;
use DB;

class MesaController extends Controller
{
    /**
     * Display a listing of the resource.
     */
    public function index()
    {
            if (Auth::user()->role !== 'admin') {
                    return view('welcome');
                }

            return view('admin_show_mesas');
    }

    public function listar_mesas_json()
    {
         if (Auth::user()->role !== 'admin') {
                return view('welcome');
            }

        $mesas = Mesa::all();
        return response()->json($mesas);
    }
    
    public function guardar_mesas(Request $request){
             if (Auth::user()->role !== 'admin') {
                return view('welcome');
            }
        $input = $request->all();
        $mesa = Mesa::create($input);
        return response()->json(['success' => true, 'mesa' => $mesa], 201);

    }

     public function mostrar_reserva($id){
        if (Auth::user()->role !== 'admin') {
                return view('welcome');
            }
        $reserva = Reserva::findOrFail($id);        
        return view('admin_mesas')->with(['reserva' => $reserva]);
    }

   

    public function change_state_mesa(Request $request, $id){
          if (Auth::user()->role !== 'admin') {
                return view('welcome');
            }
        $mesa = Mesa::find($id);
       // $mesa->state_mesa = $request->state_m
        
    }
    /**
     * Show the form for creating a new resource.
     */
    public function create()
    {
        //
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(Request $request)
    {
        //
    }

    /**
     * Display the specified resource.
     */
    public function show(Mesa $mesa)
    {
        //
    }

    /**
     * Show the form for editing the specified resource.
     */
    public function edit(Mesa $mesa)
    {
        //
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, Mesa $mesa)
    {
        //
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(Mesa $mesa)
    {
        //
    }
    public function getMesasEstado(Request $request)
{
    $request->validate([
        'fecha' => 'nullable|date_format:Y-m-d',
        'hora' => 'required|date_format:H:i:s',
    ]);

    $fecha = $request->input('fecha');
    $horaInicio = $request->input('hora_inicio');
    
    // Asignamos una duración por defecto de 2 horas
    $horaInicio = Carbon::parse($request->input('hora'))->addMinutes(1)->format('H:i:s');
    $horaFin = Carbon::parse($request->input('hora'))->addMinutes(1)->format('H:i:s');

    // Consultamos las mesas e incluimos su reserva activa en ese rango
    $mesas = Mesa::with(['DetalleReservas' => function ($query) use ($fecha, $horaInicio, $horaFin) {
        $query->where('reservation_date', $fecha)
              ->where('reservation_time', '<', $horaFin)
              ->where('reservation_out', '>', $horaInicio)
              ->where('state_asignation', '!=', 'cancelado'); // Ignorar cancelados
    }])->get();

    // Mapeamos para indicar dinámicamente si la mesa está disponible u ocupada
    $resultado = $mesas->map(function ($mesa) {
        $reservaActiva = $mesa->DetalleReservas->first();
        return [
            'id' => $mesa->id,
            'number' => $mesa->number,
            'capacity' => $mesa->capacity,
            'shape' => $mesa->shape,
            'zone' => $mesa->zone,
            'x' => $mesa->x,
            'y' => $mesa->y,
            'status' => $mesa->status ?? 'disponible',
            // Estado dinámico calculado para la hora consultada
            'is_occupied' => !is_null($reservaActiva),
            'reserva_info' => $reservaActiva
        ];
    });

    return response()->json($resultado);
}



public function bloquearMesa(Request $request, $id)
{
    $request->validate([
        'status' => 'required|in:disponible,ocupada,bloqueada',
    ]);

    $mesa = Mesa::findOrFail($id);
    $mesa->status = $request->status;
    $mesa->save();

    return response()->json([
        'message' => 'Estado de la mesa actualizado correctamente.',
        'mesa'    => $mesa,
    ]);
}

public function bloquearZona(Request $request)
{
    $request->validate([
        'zone'             => 'required|string',
        'name'             => 'required|string|max:255',
        'comensales'       => 'required|integer|min:1',
        'reservation_date' => 'required|date',
        'reservation_time' => 'required|string',
        'reservation_out'  => 'required|string',
        'descripcion'      => 'nullable|string|max:20000',
    ]);

    $mesasIds = Mesa::where('zone', $request->zone)->pluck('id');

    if ($mesasIds->isEmpty()) {
        return response()->json(['error' => 'No hay mesas registradas en esta zona.'], 404);
    }

    $horaInicio = strlen($request->reservation_time) === 5 ? $request->reservation_time . ':00' : $request->reservation_time;
    $horaFin    = strlen($request->reservation_out) === 5  ? $request->reservation_out . ':00'  : $request->reservation_out;

    // Verificar si alguna mesa de la zona ya tiene reserva o bloqueo en ese rango
    $conflictos = DetalleReservas::whereIn('id_mesa', $mesasIds)
        ->where('reservation_date', $request->reservation_date)
        ->where(function ($q) use ($horaInicio, $horaFin) {
            $q->where('reservation_time', '<', $horaFin)
              ->where('reservation_out', '>', $horaInicio);
        })
        ->get();

    if ($conflictos->isNotEmpty()) {
        return response()->json([
            'error' => 'No se puede bloquear la zona: ya existen reservas activas en ese rango de horas.'
        ], 422);
    }

    DB::transaction(function () use ($mesasIds, $request, $horaInicio, $horaFin) {
        foreach ($mesasIds as $mesaId) {
            DetalleReservas::create([
                'id_mesa'          => $mesaId,
                'id_reserva'       => $request->id_reserva,
                'name'             => $request->name,
                'comensales'       => $request->comensales,
                'ninos'            => 0,
                'service'          => 'Zona Bloqueada (' . strtoupper($request->zone) . ')',
                'descripcion'      => $request->descripcion,
                'reservation_date' => $request->reservation_date,
                'reservation_time' => $horaInicio,
                'reservation_out'  => $horaFin,
                'state_atention'   => 'ZONA BLOQUEADA',
                'state_mesa'       => 'bloqueada',
                'state_asignation' => 'asignado',
                'id_admin'          => Auth::user()->email,
            ]);
        }
    });

    return response()->json([
        'message' => "Zona {$request->zone} bloqueada para {$request->name} ({$mesasIds->count()} mesas)."
    ], 201);
}




public function destroyBloqueoZona($id)
{
    if (!Auth::check() || Auth::user()->role !== 'admin') {
        return response()->json([
            'error' => 'No autorizado.'
        ], 403);
    }

    $referencia = DetalleReservas::find($id);

    if (!$referencia) {
        return response()->json([
            'error' => 'No se encontró el bloqueo de zona.'
        ], 404);
    }

    $query = DetalleReservas::where('state_atention', 'ZONA BLOQUEADA')
        ->where('name', $referencia->name)
        ->where('reservation_date', $referencia->reservation_date)
        ->where('reservation_time', $referencia->reservation_time)
        ->where('reservation_out', $referencia->reservation_out);

    // Maneja correctamente si service es NULL en base de datos
    if (is_null($referencia->service)) {
        $query->whereNull('service');
    } else {
        $query->where('service', $referencia->service);
    }

    // Limita el borrado únicamente a las mesas de esa misma zona
    $mesaRef = Mesa::find($referencia->id_mesa);
    if ($mesaRef && $mesaRef->zone) {
        $mesasZonaIds = Mesa::where('zone', $mesaRef->zone)->pluck('id');
        $query->whereIn('id_mesa', $mesasZonaIds);
    }

    $eliminados = $query->delete();

    return response()->json([
        'message' => "Bloqueo de zona eliminado ({$eliminados} mesas liberadas)."
    ]);
}



public function destroyBloqueoMesa($id)
{
    $bloqueo = DetalleReservas::find($id);

    if (!$bloqueo) {
        return response()->json([
            'error' => 'No se encontró el bloqueo de esta mesa.'
        ], 404);
    }

    $bloqueo->delete();

    return response()->json([
        'message' => 'Bloqueo de mesa eliminado correctamente.'
    ]);
}


}

"use client"

import { useState, useEffect, type ElementType, type ReactNode } from "react"
import { collection, getDocs, query, orderBy, onSnapshot, doc, getDoc } from "firebase/firestore"
import { db } from "@/lib/firebase"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  CheckCircle,
  XCircle,
  Clock,
  Loader2,
  UserCheck,
  TrendingUp,
  Utensils,
  Activity,
  ChefHat,
  GraduationCap,
  Package,
  AlertTriangle,
} from "lucide-react"
import { Progress } from "@/components/ui/progress"
import type { MealInventory } from "@/lib/firestore-service"

interface PersonData {
  id: string
  puesto: string
  identificacion: string
  nombre: string
  programa: string
  cuposExtras: number
}

interface AccessLog {
  id: string
  identificacion: string
  timestamp: string
  status: "granted" | "denied" | "q10_success" | "q10_failed"
  details?: string
  grantedByUserId?: string
  grantedByUserName?: string
  grantedByUserEmail?: string
  grantedByUserRole?: string
  mesaUsada?: number
}

interface UserStats {
  userId: string
  userName: string
  userEmail: string
  userRole: string
  accedidos: number
  denegados: number
  total: number
}

interface MesaConfig {
  id: string
  numero: number
  nombre: string
  activa: boolean
}

interface BuffetStats {
  mesasActivas: number
  totalMesas: number
  comidasEntregadas: number
  ingresosPorComida: number
  mesaMasActiva: { numero: number; entregas: number } | null
  promedioEntregasPorMesa: number
}

interface UserData {
  id: string
  fullName: string
  role: string
  idNumber: string
}

interface DashboardStatsProps {
  currentUserRole?: string
  userName?: string
}

type StatTone = "neutral" | "positive" | "danger" | "warning" | "info"

function StatTile({
  label,
  value,
  hint,
  icon: Icon,
  tone = "neutral",
  lead = false,
}: {
  label: string
  value: ReactNode
  hint?: string
  icon: ElementType
  tone?: StatTone
  lead?: boolean
}) {
  if (lead) {
    return (
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-uparsistem-700 via-uparsistem-700 to-uparsistem-900 p-3 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_16px_32px_-16px_rgba(40,107,4,0.65)] motion-safe:transition-transform motion-safe:duration-300 motion-safe:hover:-translate-y-1">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-6 -top-8 size-24 rounded-full bg-uparsistem-300/40 blur-2xl"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-8 -left-4 size-20 rounded-full bg-white/20 blur-xl"
        />
        <div className="relative">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-white/85">{label}</span>
            <span className="flex size-7 items-center justify-center rounded-lg bg-white/15 text-white ring-1 ring-white/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_4px_8px_-4px_rgba(0,0,0,0.45)]">
              <Icon className="size-3.5" />
            </span>
          </div>
          <p className="mt-2 text-2xl md:text-3xl font-semibold tabular-nums">{value}</p>
          {hint && <p className="mt-0.5 text-[11px] text-white/80">{hint}</p>}
        </div>
      </div>
    )
  }

  const valueTone: Record<StatTone, string> = {
    neutral: "text-gray-900",
    positive: "text-emerald-600",
    danger: "text-rose-600",
    warning: "text-amber-700",
    info: "text-sky-700",
  }
  const iconTone: Record<StatTone, string> = {
    neutral: "bg-gradient-to-br from-gray-500 to-gray-700",
    positive: "bg-gradient-to-br from-emerald-500 to-emerald-700",
    danger: "bg-gradient-to-br from-rose-500 to-rose-700",
    warning: "bg-gradient-to-br from-amber-400 to-amber-600",
    info: "bg-gradient-to-br from-sky-500 to-indigo-600",
  }
  const glowTone: Record<StatTone, string> = {
    neutral: "bg-gray-200/40",
    positive: "bg-emerald-200/40",
    danger: "bg-rose-200/50",
    warning: "bg-amber-200/50",
    info: "bg-sky-200/40",
  }

  return (
    <div className="relative overflow-hidden rounded-2xl border border-white bg-gradient-to-b from-white to-gray-50 p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_1px_2px_rgba(16,24,40,0.06),0_12px_24px_-14px_rgba(16,24,40,0.22)] motion-safe:transition-transform motion-safe:duration-200 motion-safe:hover:-translate-y-0.5">
      <div
        aria-hidden
        className={`pointer-events-none absolute -right-6 -top-8 size-20 rounded-full blur-2xl ${glowTone[tone]}`}
      />
      <div className="relative">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-gray-500">{label}</span>
          <span
            className={`flex size-7 items-center justify-center rounded-lg text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_4px_8px_-4px_rgba(16,24,40,0.5)] ${iconTone[tone]}`}
          >
            <Icon className="size-3.5" />
          </span>
        </div>
        <p className={`mt-2 text-xl md:text-2xl font-semibold tabular-nums ${valueTone[tone]}`}>{value}</p>
        {hint && <p className="mt-0.5 text-[11px] text-gray-500">{hint}</p>}
      </div>
    </div>
  )
}

export function DashboardStats({ currentUserRole = "administrador", userName = "" }: DashboardStatsProps) {
  const [allPersons, setAllPersons] = useState<PersonData[]>([])
  const [accessLogs, setAccessLogs] = useState<AccessLog[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [mesasConfig, setMesasConfig] = useState<MesaConfig[]>([])
  const [buffetStats, setBuffetStats] = useState<BuffetStats>({
    mesasActivas: 0,
    totalMesas: 0,
    comidasEntregadas: 0,
    ingresosPorComida: 0,
    mesaMasActiva: null,
    promedioEntregasPorMesa: 0,
  })
  const [realTimeUpdates, setRealTimeUpdates] = useState(0)
  const [usersCache, setUsersCache] = useState<Map<string, UserData>>(new Map())
  const [adminOperativoStats, setAdminOperativoStats] = useState<UserStats[]>([])
  const [bufeteStats, setBuffeteStats] = useState<UserStats[]>([])
  const [mealInventory, setMealInventory] = useState<MealInventory | null>(null)

  useEffect(() => {
    loadInitialData()
    setupRealTimeListeners()
  }, [])

  const loadInitialData = async () => {
    setLoading(true)
    setError(null)
    try {
      const personsSnapshot = await getDocs(collection(db, "personas"))
      const personsData: PersonData[] = []
      personsSnapshot.forEach((doc) => {
        personsData.push({
          id: doc.id,
          ...doc.data(),
        } as PersonData)
      })
      setAllPersons(personsData)

      const mesasSnapshot = await getDocs(collection(db, "mesas_config"))
      const mesasData: MesaConfig[] = []
      mesasSnapshot.forEach((doc) => {
        mesasData.push({
          id: doc.id,
          ...doc.data(),
        } as MesaConfig)
      })
      setMesasConfig(mesasData)
    } catch (err) {
      
      setError("Error al cargar los datos de las estadísticas.")
    } finally {
      setLoading(false)
    }
  }

  const setupRealTimeListeners = () => {
    const logsQuery = query(collection(db, "access_logs"), orderBy("timestamp", "desc"))
    const unsubscribeLogs = onSnapshot(logsQuery, (snapshot) => {
      const logsData: AccessLog[] = []
      snapshot.forEach((doc) => {
        logsData.push({
          id: doc.id,
          ...doc.data(),
        } as AccessLog)
      })
      setAccessLogs(logsData)
      setRealTimeUpdates((prev) => prev + 1)
    })

    const mesasQuery = query(collection(db, "mesas_config"))
    const unsubscribeMesas = onSnapshot(mesasQuery, (snapshot) => {
      const mesasData: MesaConfig[] = []
      snapshot.forEach((doc) => {
        mesasData.push({
          id: doc.id,
          ...doc.data(),
        } as MesaConfig)
      })
      setMesasConfig(mesasData)
    })

    const inventoryRef = doc(db, "config", "meal_inventory")
    const unsubscribeInventory = onSnapshot(inventoryRef, (docSnapshot) => {
      if (docSnapshot.exists()) {
        setMealInventory(docSnapshot.data() as MealInventory)
      }
    })

    return () => {
      unsubscribeLogs()
      unsubscribeMesas()
      unsubscribeInventory()
    }
  }

  useEffect(() => {
    if (mesasConfig.length > 0 && accessLogs.length > 0) {
      calculateBuffetStats()
    }
  }, [mesasConfig, accessLogs, realTimeUpdates])

  const calculateBuffetStats = () => {
    const mesasActivas = mesasConfig.filter((mesa) => mesa.activa).length
    const totalMesas = mesasConfig.length

    const entregasComida = accessLogs.filter(
      (log) => (log.status === "granted" || log.status === "q10_success") && log.mesaUsada !== undefined,
    )

    const comidasEntregadas = entregasComida.length
    const precioPorComida = 8000
    const ingresosPorComida = comidasEntregadas * precioPorComida

    const entregasPorMesa = new Map<number, number>()
    entregasComida.forEach((log) => {
      if (log.mesaUsada !== undefined) {
        entregasPorMesa.set(log.mesaUsada, (entregasPorMesa.get(log.mesaUsada) || 0) + 1)
      }
    })

    let mesaMasActiva: { numero: number; entregas: number } | null = null
    let maxEntregas = 0
    entregasPorMesa.forEach((entregas, mesa) => {
      if (entregas > maxEntregas) {
        maxEntregas = entregas
        mesaMasActiva = { numero: mesa, entregas }
      }
    })

    const promedioEntregasPorMesa = mesasActivas > 0 ? Math.round(comidasEntregadas / mesasActivas) : 0

    setBuffetStats({
      mesasActivas,
      totalMesas,
      comidasEntregadas,
      ingresosPorComida,
      mesaMasActiva,
      promedioEntregasPorMesa,
    })
  }

  const fetchUserData = async (userId: string): Promise<UserData | null> => {
    try {
      if (usersCache.has(userId)) {
        return usersCache.get(userId)!
      }

      const userDoc = await getDoc(doc(db, "users", userId))
      if (userDoc.exists()) {
        const userData: UserData = {
          id: userDoc.id,
          ...userDoc.data(),
        } as UserData

        setUsersCache((prev) => new Map(prev).set(userId, userData))
        return userData
      }
      return null
    } catch (error) {
      
      return null
    }
  }

  const getFilteredLogs = () => {
    return accessLogs
  }

  const getUserStats = async (): Promise<{ adminOperativo: UserStats[]; bufete: UserStats[] }> => {
    const adminOperativoMap = new Map<string, UserStats>()
    const bufeteMap = new Map<string, UserStats>()

    const filteredLogs = getFilteredLogs()

    for (const log of filteredLogs) {
      if (log.grantedByUserId) {
        let userName = log.grantedByUserName || "Usuario desconocido"
        let userRole = log.grantedByUserRole || "Usuario"

        if (!log.grantedByUserName || !log.grantedByUserRole) {
          const userData = await fetchUserData(log.grantedByUserId)
          if (userData) {
            userName = userData.fullName || userName
            userRole = userData.role || userRole
          }
        }

        const isBufete = userRole.toLowerCase() === "bufete"
        const targetMap = isBufete ? bufeteMap : adminOperativoMap

        const existing = targetMap.get(log.grantedByUserId)
        const isGranted = log.status === "granted" || log.status === "q10_success"
        const isDenied = log.status === "denied" || log.status === "q10_failed"

        if (existing) {
          if (isGranted) {
            existing.accedidos++
          }
          if (isDenied) {
            existing.denegados++
          }
          existing.total = existing.accedidos + existing.denegados
        } else {
          const accedidos = isGranted ? 1 : 0
          const denegados = isDenied ? 1 : 0

          targetMap.set(log.grantedByUserId, {
            userId: log.grantedByUserId,
            userName: userName,
            userEmail: log.grantedByUserEmail || "",
            userRole: userRole,
            accedidos,
            denegados,
            total: accedidos + denegados,
          })
        }
      }
    }

    const adminOperativoStats = Array.from(adminOperativoMap.values())
      .filter((stat) => stat.userName !== "Usuario desconocido")
      .sort((a, b) => b.total - a.total)

    const bufeteStatsArray = Array.from(bufeteMap.values())
      .filter((stat) => stat.userName !== "Usuario desconocido")
      .sort((a, b) => b.total - a.total)

    return { adminOperativo: adminOperativoStats, bufete: bufeteStatsArray }
  }

  useEffect(() => {
    const loadUserStats = async () => {
      const stats = await getUserStats()
      setAdminOperativoStats(stats.adminOperativo)
      setBuffeteStats(stats.bufete)
    }
    if (accessLogs.length > 0) {
      loadUserStats()
    }
  }, [accessLogs, realTimeUpdates, currentUserRole])

  const getUniqueAccessLogs = () => {
    const filteredLogs = getFilteredLogs()
    const uniqueLogs = new Map<string, AccessLog>()

    filteredLogs.forEach((log) => {
      if (
        !uniqueLogs.has(log.identificacion) ||
        new Date(log.timestamp) > new Date(uniqueLogs.get(log.identificacion)!.timestamp)
      ) {
        uniqueLogs.set(log.identificacion, log)
      }
    })
    return Array.from(uniqueLogs.values())
  }

  const getEntregasPorMesa = () => {
    const entregasPorMesa = new Map<number, number>()
    const entregasComida = accessLogs.filter(
      (log) => (log.status === "granted" || log.status === "q10_success") && log.mesaUsada !== undefined,
    )

    entregasComida.forEach((log) => {
      if (log.mesaUsada !== undefined) {
        entregasPorMesa.set(log.mesaUsada, (entregasPorMesa.get(log.mesaUsada) || 0) + 1)
      }
    })

    return Array.from(entregasPorMesa.entries())
      .map(([mesa, entregas]) => ({ mesa, entregas }))
      .sort((a, b) => b.entregas - a.entregas)
  }

  const uniqueAccessLogs = getUniqueAccessLogs()
  const allUserStatsMap = new Map<string, UserStats>()
  ;[...adminOperativoStats, ...bufeteStats].forEach((stat) => {
    const existing = allUserStatsMap.get(stat.userId)
    if (existing) {
      existing.accedidos += stat.accedidos
      existing.denegados += stat.denegados
      existing.total += stat.total
    } else {
      allUserStatsMap.set(stat.userId, { ...stat })
    }
  })

  const allUserStats = Array.from(allUserStatsMap.values())
  const topUser = allUserStats.sort((a, b) => b.total - a.total)[0]

  const grantedAccessCount = uniqueAccessLogs.filter(
    (log) => log.status === "granted" || log.status === "q10_success",
  ).length
  const deniedAccessCount = uniqueAccessLogs.filter(
    (log) => log.status === "denied" || log.status === "q10_failed",
  ).length
  const scannedIdentifications = new Set(uniqueAccessLogs.map((log) => log.identificacion))
  const waitingPersonsCount = allPersons.filter((person) => !scannedIdentifications.has(person.identificacion)).length
  const totalPersonsCount = allPersons.length
  const graduandosRegistrados = totalPersonsCount
  const entregasPorMesa = getEntregasPorMesa()

  const inventoryPercentage = mealInventory
    ? (mealInventory.comidasDisponibles / mealInventory.totalComidas) * 100
    : 100
  const isLowInventory = inventoryPercentage < 20

  if (loading) {
    return (
    <div className="flex flex-1 flex-col gap-6 p-3 md:p-6 bg-gradient-to-b from-gray-50 via-gray-50 to-uparsistem-50/40 min-h-screen">
        <div className="space-y-2">
          <div className="h-3 w-24 rounded bg-gray-200/80" />
          <div className="h-6 w-56 rounded bg-gray-200/80" />
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-28 rounded-xl border border-gray-200 bg-white p-4">
              <div className="h-3 w-20 rounded bg-gray-100" />
              <div className="mt-4 h-7 w-16 rounded bg-gray-100" />
            </div>
          ))}
        </div>
        <div className="h-40 rounded-xl border border-gray-200 bg-white" />
      </div>
    )
  }

  return (
    <div className="flex flex-1 flex-col gap-6 p-3 md:p-6 bg-gray-50/60 min-h-screen">
      {/* Page header */}
      <header className="relative overflow-hidden rounded-2xl border border-uparsistem-900/10 bg-gradient-to-br from-uparsistem-50 via-white to-emerald-50/60 p-4 md:p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_1px_2px_rgba(16,24,40,0.06),0_18px_36px_-22px_rgba(40,107,4,0.4)]">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-10 -top-12 size-40 rounded-full bg-uparsistem-300/30 blur-3xl"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute right-5 top-1/2 hidden [transform:perspective(600px)_translateY(-50%)_rotateX(10deg)_rotateY(-16deg)] sm:block"
        >
          <div className="flex -space-x-3">
            <div className="size-10 rounded-xl bg-gradient-to-br from-uparsistem-400 to-uparsistem-600 shadow-[inset_0_1px_0_rgba(255,255,255,0.4),0_8px_16px_-8px_rgba(40,107,4,0.6)]" />
            <div className="size-10 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 shadow-[inset_0_1px_0_rgba(255,255,255,0.4),0_8px_16px_-8px_rgba(4,120,87,0.6)]" />
            <div className="size-10 rounded-xl bg-gradient-to-br from-lime-300 to-uparsistem-500 shadow-[inset_0_1px_0_rgba(255,255,255,0.4),0_8px_16px_-8px_rgba(40,107,4,0.6)]" />
          </div>
        </div>
        <div className="relative sm:pr-28">
          <h1 className="text-xl md:text-2xl font-semibold text-gray-900">
            {userName ? `Hola, ${userName}` : "Resumen general"}
          </h1>
          <p className="mt-0.5 text-sm text-gray-500">Estado operativo del sistema de acceso</p>
        </div>
      </header>

      {error && (
        <Alert variant="destructive" className="rounded-xl">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Primary metrics */}
      <section className="flex flex-col gap-3" aria-labelledby="metrics-heading">
        <h2 id="metrics-heading" className="text-xs font-semibold uppercase tracking-wider text-gray-500">
          Métricas principales
        </h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatTile
            label="Accesos permitidos"
            value={grantedAccessCount}
            hint={`de ${totalPersonsCount} registrados`}
            icon={CheckCircle}
            tone="positive"
            lead
          />
          <StatTile
            label="Accesos denegados"
            value={deniedAccessCount}
            hint="Rechazados en total"
            icon={XCircle}
            tone={deniedAccessCount > 0 ? "danger" : "neutral"}
          />
          <StatTile
            label="En espera"
            value={waitingPersonsCount}
            hint="Sin procesar"
            icon={Clock}
            tone={waitingPersonsCount > 0 ? "warning" : "neutral"}
          />
          <StatTile
            label="Registrados"
            value={graduandosRegistrados}
            hint="Graduandos en base"
            icon={GraduationCap}
            tone="info"
          />
        </div>
      </section>

      {/* Inventory */}
      {mealInventory && (
        <section className="flex flex-col gap-3" aria-labelledby="inventory-heading">
          <h2 id="inventory-heading" className="text-xs font-semibold uppercase tracking-wider text-gray-500">
            Inventario de comidas
          </h2>
          <div className="relative overflow-hidden rounded-2xl border border-white bg-gradient-to-br from-white via-white to-emerald-50/50 p-4 md:p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_1px_2px_rgba(16,24,40,0.06),0_16px_32px_-18px_rgba(16,24,40,0.22)]">
            <div
              aria-hidden
              className={`pointer-events-none absolute -right-10 -top-10 size-32 rounded-full blur-3xl ${isLowInventory ? "bg-rose-200/50" : "bg-uparsistem-200/40"}`}
            />
            <div className="relative flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <span
                    className={`flex size-7 items-center justify-center rounded-lg text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_4px_8px_-4px_rgba(16,24,40,0.5)] ${isLowInventory ? "bg-gradient-to-br from-rose-500 to-rose-700" : "bg-gradient-to-br from-uparsistem-500 to-uparsistem-700"}`}
                  >
                    <Package className="size-3.5" />
                  </span>
                  <p className="text-xs font-medium text-gray-500">Comidas disponibles</p>
                </div>
                <p
                  className={`mt-3 text-3xl md:text-4xl font-semibold tabular-nums ${isLowInventory ? "text-rose-600" : "text-uparsistem-700"}`}
                >
                  {mealInventory.comidasDisponibles}
                </p>
                <p className="mt-1 text-xs text-gray-400">
                  de {mealInventory.totalComidas} · {inventoryPercentage.toFixed(1)}% restante
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:min-w-[240px]">
                <div className="rounded-lg bg-amber-50 p-3 ring-1 ring-amber-100">
                  <p className="text-xs text-amber-700/80">Entregadas</p>
                  <p className="mt-1 text-lg font-semibold tabular-nums text-amber-800">{mealInventory.comidasConsumidas}</p>
                </div>
                <div className="rounded-lg bg-emerald-50 p-3 ring-1 ring-emerald-100">
                  <p className="text-xs text-emerald-700/80">Mesas activas</p>
                  <p className="mt-1 text-lg font-semibold tabular-nums text-emerald-800">
                    {buffetStats.mesasActivas}
                    <span className="text-sm font-normal text-emerald-600/70">/{buffetStats.totalMesas}</span>
                  </p>
                </div>
                <div className="col-span-2 rounded-lg bg-sky-50 p-3 ring-1 ring-sky-100">
                  <p className="text-xs text-sky-700/80">Comidas entregadas en bufetes</p>
                  <p className="mt-1 text-lg font-semibold tabular-nums text-sky-800">{buffetStats.comidasEntregadas}</p>
                </div>
              </div>
            </div>
            <div className="relative mt-5 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-gray-500">Progreso de entrega</span>
                <span className="font-semibold tabular-nums text-gray-700">
                  {((mealInventory.comidasConsumidas / mealInventory.totalComidas) * 100).toFixed(1)}%
                </span>
              </div>
              <Progress
                value={(mealInventory.comidasConsumidas / mealInventory.totalComidas) * 100}
                className={`h-2 rounded-full ${isLowInventory ? "[&>div]:bg-gradient-to-r [&>div]:from-rose-500 [&>div]:to-red-600" : "[&>div]:bg-gradient-to-r [&>div]:from-emerald-500 [&>div]:to-lime-500"}`}
              />
            </div>
            {isLowInventory && (
              <div className="relative mt-4 flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2">
                <AlertTriangle className="size-4 shrink-0 text-rose-600" />
                <p className="text-xs font-medium text-rose-700">
                  Inventario bajo: solo quedan {mealInventory.comidasDisponibles} comidas ({inventoryPercentage.toFixed(1)}%).
                </p>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Activity */}
      <section className="flex flex-col gap-3" aria-labelledby="activity-heading">
        <h2 id="activity-heading" className="text-xs font-semibold uppercase tracking-wider text-gray-500">
          Actividad por usuario
        </h2>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card className="relative overflow-hidden rounded-2xl border border-white bg-gradient-to-b from-white to-gray-50 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_1px_2px_rgba(16,24,40,0.06),0_16px_32px_-20px_rgba(16,24,40,0.22)]">
            <div
              aria-hidden
              className="pointer-events-none absolute -right-8 -top-10 size-28 rounded-full bg-emerald-200/30 blur-3xl"
            />
            <CardHeader className="relative p-4 md:p-6 pb-3">
              <CardTitle className="flex items-center gap-2 text-sm md:text-base font-semibold text-gray-900">
                <span className="flex size-7 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-500 to-emerald-700 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_4px_8px_-4px_rgba(16,24,40,0.5)]">
                  <TrendingUp className="size-3.5" />
                </span>
                Usuario más activo
              </CardTitle>
            </CardHeader>
            <CardContent className="relative p-4 md:p-6 pt-0">
              {topUser ? (
                <div className="flex items-center gap-3 rounded-xl border border-emerald-100 bg-gradient-to-br from-emerald-50/80 to-white p-3 md:p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_8px_16px_-12px_rgba(16,24,40,0.25)]">
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-700 text-sm font-bold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_6px_12px_-6px_rgba(4,120,87,0.7)]">
                    1
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-gray-900">{topUser.userName}</p>
                    <p className="truncate text-xs capitalize text-gray-500">
                      {topUser.userRole} · {topUser.total} registros
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <div className="text-center">
                      <p className="text-sm font-semibold tabular-nums text-emerald-600">{topUser.accedidos}</p>
                      <p className="text-[10px] font-medium text-gray-400">Accesos</p>
                    </div>
                    <div className="h-8 w-px bg-emerald-200/70" />
                    <div className="text-center">
                      <p className="text-sm font-semibold tabular-nums text-rose-500">{topUser.denegados}</p>
                      <p className="text-[10px] font-medium text-gray-400">Denegados</p>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="py-6 text-center text-sm text-gray-400">No hay datos de usuarios disponibles</p>
              )}
            </CardContent>
          </Card>

          <Card className="relative overflow-hidden rounded-2xl border border-white bg-gradient-to-b from-white to-gray-50 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_1px_2px_rgba(16,24,40,0.06),0_16px_32px_-20px_rgba(16,24,40,0.22)]">
            <div
              aria-hidden
              className="pointer-events-none absolute -right-8 -top-10 size-28 rounded-full bg-indigo-200/30 blur-3xl"
            />
            <CardHeader className="relative p-4 md:p-6 pb-3">
              <CardTitle className="flex items-center gap-2 text-sm md:text-base font-semibold text-gray-900">
                <span className="flex size-7 items-center justify-center rounded-lg bg-gradient-to-br from-sky-500 to-indigo-600 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_4px_8px_-4px_rgba(16,24,40,0.5)]">
                  <Activity className="size-3.5" />
                </span>
                Historial por usuario
              </CardTitle>
            </CardHeader>
            <CardContent className="relative p-4 md:p-6 pt-0">
              <div className="space-y-4">
                {adminOperativoStats.length > 0 && (
                  <div>
                    <div className="mb-2 flex items-center gap-2">
                      <UserCheck className="size-3.5 text-sky-500" />
                      <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-500">Admin / Operativo</h3>
                    </div>
                    <div className="space-y-1.5">
                      {adminOperativoStats.slice(0, 5).map((user, index) => (
                        <div
                          key={user.userId}
                          className="flex items-center justify-between gap-2 rounded-lg border border-gray-100 bg-gray-50/60 px-2.5 py-2 transition-colors hover:bg-gray-100/70"
                        >
                          <div className="flex min-w-0 flex-1 items-center gap-2.5">
                            <div className="flex size-6 shrink-0 items-center justify-center rounded-md bg-white text-[10px] font-semibold text-gray-500 ring-1 ring-gray-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_2px_4px_-2px_rgba(16,24,40,0.15)]">
                              {index + 1}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-xs font-medium text-gray-900 md:text-sm">{user.userName}</p>
                              <p className="truncate text-[10px] capitalize text-gray-500 md:text-xs">{user.userRole}</p>
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-2.5">
                            <div className="text-center">
                              <p className="text-xs font-semibold tabular-nums text-emerald-600 md:text-sm">{user.accedidos}</p>
                              <p className="text-[10px] text-gray-400">Acc</p>
                            </div>
                            <div className="text-center">
                              <p className="text-xs font-semibold tabular-nums text-red-500 md:text-sm">{user.denegados}</p>
                              <p className="text-[10px] text-gray-400">Den</p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {bufeteStats.length > 0 && (
                  <div>
                    <div className="mb-2 flex items-center gap-2">
                      <ChefHat className="size-3.5 text-amber-500" />
                      <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-500">Bufete</h3>
                    </div>
                    <div className="space-y-1.5">
                      {bufeteStats.slice(0, 5).map((user, index) => (
                        <div
                          key={user.userId}
                          className="flex items-center justify-between gap-2 rounded-lg border border-gray-100 bg-gray-50/60 px-2.5 py-2 transition-colors hover:bg-gray-100/70"
                        >
                          <div className="flex min-w-0 flex-1 items-center gap-2.5">
                            <div className="flex size-6 shrink-0 items-center justify-center rounded-md bg-white text-[10px] font-semibold text-gray-500 ring-1 ring-gray-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_2px_4px_-2px_rgba(16,24,40,0.15)]">
                              {index + 1}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-xs font-medium text-gray-900 md:text-sm">{user.userName}</p>
                              <p className="truncate text-[10px] capitalize text-gray-500 md:text-xs">{user.userRole}</p>
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-2.5">
                            <div className="text-center">
                              <p className="text-xs font-semibold tabular-nums text-emerald-600 md:text-sm">{user.accedidos}</p>
                              <p className="text-[10px] text-gray-400">Acc</p>
                            </div>
                            <div className="text-center">
                              <p className="text-xs font-semibold tabular-nums text-red-500 md:text-sm">{user.denegados}</p>
                              <p className="text-[10px] text-gray-400">Den</p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {adminOperativoStats.length === 0 && bufeteStats.length === 0 && (
                  <p className="py-6 text-center text-sm text-gray-400">No hay datos de usuarios disponibles</p>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </section>
    </div>
  )
}
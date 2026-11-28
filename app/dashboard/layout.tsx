"use client"

import { useAuth } from "@/components/auth-provider"
import { AppSidebar } from "@/components/app-sidebar"
import { MobileBottomNav } from "@/components/mobile-bottom-nav"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { LogOut, Home, Scan, DoorOpen, Table, Utensils, Users, Database, Package, Shield, Check, Scale, Eye } from "lucide-react"
import { usePathname } from "next/navigation"
import { useRouter } from "next/navigation"
import { useState, useEffect, useRef } from "react"
import { useIsMobile } from "@/hooks/use-mobile"

const viewConfig: Record<string, { icon: React.ElementType; title: string }> = {
  "/dashboard": { icon: Home, title: "Inicio" },
  "/dashboard/escanear": { icon: Scan, title: "Escanear" },
  "/dashboard/control-acceso": { icon: DoorOpen, title: "Control de Acceso" },
  "/dashboard/inventario": { icon: Package, title: "Inventario de Comidas" },
  "/dashboard/bufetes": { icon: Utensils, title: "Gestión de Bufetes" },
  "/dashboard/control-bufetes": { icon: Table, title: "Control de Mesas" },
  "/dashboard/usuarios": { icon: Users, title: "Usuarios" },
  "/dashboard/base-datos": { icon: Database, title: "Base de Datos" },
  "/dashboard/consultas": { icon: Eye, title: "Consultas" },
  "/dashboard/mesas-bufete": { icon: Utensils, title: "Mesas Bufete" },
}

const roleLabels: Record<string, string> = {
  administrador: "Admin",
  bufete: "Bufete",
  consultor: "Consultor",
  operativo: "Operativo",
}

const roleIcons: Record<string, React.ElementType> = {
  administrador: Shield,
  bufete: Scale,
  consultor: Eye,
  operativo: Users,
}

const roleIconColors: Record<string, string> = {
  administrador: "text-uparsistem-600",
  bufete: "text-emerald-600",
  consultor: "text-purple-600",
  operativo: "text-blue-600",
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { user, loading, fullName, logout, activeRole, availableRoles, switchRole } = useAuth()
  const router = useRouter()
  const pathname = usePathname()
  const isMobile = useIsMobile()
  const [showLogoutModal, setShowLogoutModal] = useState(false)
  const prevRoleRef = useRef(activeRole)
  const roleInitializedRef = useRef(false)

  useEffect(() => {
    if (!loading && !user) router.push("/")
  }, [user, loading, router])

  useEffect(() => {
    if (!loading && activeRole === "consultor" && pathname !== "/dashboard/consultas") {
      router.push("/dashboard/consultas")
    }
  }, [loading, activeRole, pathname, router])

  useEffect(() => {
    if (loading || !activeRole) return

    // No redirige en la carga inicial del rol; solo cuando el usuario cambia de rol.
    if (!roleInitializedRef.current) {
      roleInitializedRef.current = true
      prevRoleRef.current = activeRole
      return
    }

    if (prevRoleRef.current === activeRole) return
    prevRoleRef.current = activeRole

    if (activeRole === "administrador") {
      if (pathname !== "/dashboard") router.replace("/dashboard")
    } else if ((activeRole === "operativo" || activeRole === "bufete") && pathname !== "/dashboard/escanear") {
      router.replace("/dashboard/escanear")
    }
  }, [loading, activeRole, pathname, router])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 via-white to-emerald-50/20">
        <div className="text-center">
          <div className="relative mx-auto w-10 h-10">
            <div className="absolute inset-0 rounded-full border-2 border-gray-200" />
            <div className="absolute inset-0 rounded-full border-2 border-t-uparsistem-500 animate-spin" />
          </div>
          <p className="mt-3 text-sm text-gray-400 font-medium">Cargando...</p>
        </div>
      </div>
    )
  }

  if (!user) return null

  const currentView = viewConfig[pathname] || viewConfig["/dashboard"]
  const ActiveRoleIcon = roleIcons[activeRole ?? ""] ?? Users
  const activeRoleColor = roleIconColors[activeRole ?? ""] ?? "text-gray-500"

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset>
        <header className="flex h-14 md:h-16 shrink-0 items-center gap-3 border-b border-gray-200/70 bg-white/90 px-3.5 md:px-6 shadow-[0_1px_2px_rgba(16,24,40,0.04)] backdrop-blur-md">
          {isMobile ? (
            <>
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-uparsistem-600 to-uparsistem-700 shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_2px_6px_-2px_rgba(40,107,4,0.5)]">
                  <img src="/logo.webp" alt="Uparsistem" className="h-5 w-auto brightness-0 invert" />
                </div>
                <div className="min-w-0">
                  <h1 className="truncate text-[15px] font-semibold leading-tight tracking-tight text-gray-900">
                    {currentView.title}
                  </h1>
                  <p className="text-[11px] font-medium leading-tight text-gray-400">Uparsistem</p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {availableRoles.length > 1 ? (
                  <Select
                    value={activeRole ?? undefined}
                    onValueChange={(value) => switchRole(value as (typeof availableRoles)[number])}
                  >
                    <SelectTrigger className="h-8 w-auto gap-1 rounded-lg border-gray-200/70 bg-white/70 px-2.5 text-xs font-medium text-gray-600 shadow-none hover:bg-white focus:ring-2 focus:ring-uparsistem-500/30 focus:ring-offset-0 [&>span]:line-clamp-none">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent align="end" className="rounded-xl">
                      {availableRoles.map((role) => {
                        const RoleIcon = roleIcons[role] ?? Users
                        return (
                          <SelectItem key={role} value={role} className="text-xs">
                            <span className="flex items-center gap-2">
                              <RoleIcon className={`size-3.5 ${roleIconColors[role] ?? "text-gray-500"}`} />
                              {roleLabels[role] ?? role}
                            </span>
                          </SelectItem>
                        )
                      })}
                    </SelectContent>
                  </Select>
                ) : (
                  <span className="flex items-center gap-1 rounded-full border border-gray-200 bg-white px-2 py-0.5 text-[10px] font-medium text-gray-600">
                    <ActiveRoleIcon className={`size-3 ${activeRoleColor}`} />
                    {roleLabels[activeRole ?? ""] ?? activeRole}
                  </span>
                )}
                <span className="h-6 w-px bg-gray-200" />
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button className="flex items-center justify-center size-8 rounded-lg bg-gradient-to-br from-uparsistem-600 to-uparsistem-700 text-white text-xs font-bold ring-2 ring-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_2px_6px_-2px_rgba(40,107,4,0.5)] shrink-0">
                      {(fullName || user?.idNumber || "U")[0].toUpperCase()}
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56 rounded-xl">
                    <div className="px-3 py-2.5 border-b border-gray-100">
                      <p className="text-sm font-semibold truncate text-gray-900">{fullName || "Usuario"}</p>
                      <p className="text-xs text-gray-400">ID: {user?.idNumber || ""}</p>
                    </div>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={() => setShowLogoutModal(true)} className="gap-2.5 text-red-600 focus:text-red-600 rounded-lg mt-1">
                      <LogOut className="size-4" />
                      <span>Cerrar sesión</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </>
          ) : (
            <div className="flex w-full items-center gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-uparsistem-600 to-uparsistem-700 shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_2px_6px_-2px_rgba(40,107,4,0.5)]">
                <img src="/logo.webp" alt="Uparsistem" className="h-5 w-auto brightness-0 invert" />
              </div>
              <div className="min-w-0 flex-1">
                <h1 className="truncate text-base font-semibold leading-tight tracking-tight text-gray-900">{currentView.title}</h1>
                <p className="text-[11px] font-medium leading-tight text-gray-400">Uparsistem · Control de Acceso</p>
              </div>
              <span className="h-7 w-px bg-gray-200" />
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="flex shrink-0 items-center gap-2.5 rounded-lg py-1 pl-1 pr-1.5 transition-colors hover:bg-gray-50">
                    <span className="hidden text-sm font-medium text-gray-600 lg:block">{fullName || ""}</span>
                    <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-uparsistem-600 to-uparsistem-700 text-xs font-bold text-white ring-2 ring-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_2px_6px_-2px_rgba(40,107,4,0.5)]">
                      {(fullName || user?.idNumber || "U")[0].toUpperCase()}
                    </div>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56 rounded-xl">
                  <div className="px-3 py-2.5 border-b border-gray-100">
                    <p className="text-sm font-semibold truncate text-gray-900">{fullName || "Usuario"}</p>
                    <p className="text-xs text-gray-400">ID: {user?.idNumber || ""}</p>
                  </div>
                  {availableRoles.length > 1 && (
                    <>
                      <div className="px-3 pt-2.5 pb-1 text-[10px] font-semibold text-gray-400 uppercase tracking-wider">Cambiar Rol</div>
                      {availableRoles.map((role) => {
                        const isActive = role === activeRole
                        const RoleIcon = role === "administrador" ? Shield : role === "bufete" ? Scale : Users
                        const roleGrad = role === "administrador" ? "from-uparsistem-500 to-uparsistem-600" : role === "bufete" ? "from-emerald-500 to-green-600" : "from-blue-500 to-indigo-600"
                        return (
                          <DropdownMenuItem
                            key={role}
                            onClick={() => switchRole(role)}
                            disabled={isActive}
                            className="gap-2.5 py-2 cursor-pointer rounded-lg"
                          >
                            <div className={`flex size-6 items-center justify-center rounded-lg bg-gradient-to-br ${roleGrad} text-white shrink-0 shadow-sm`}>
                              <RoleIcon className="size-3" />
                            </div>
                            <span className="flex-1 capitalize text-sm">{role}</span>
                            {isActive && <Check className="size-3.5 text-uparsistem-600" />}
                          </DropdownMenuItem>
                        )
                      })}
                    </>
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => setShowLogoutModal(true)} className="gap-2.5 text-red-600 focus:text-red-600 rounded-lg mt-1">
                    <LogOut className="size-4" />
                    <span>Cerrar sesión</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )}
        </header>
        <div className={isMobile ? "pb-16" : ""}>
          {children}
        </div>
      </SidebarInset>
      {isMobile && <MobileBottomNav />}
      <AlertDialog open={showLogoutModal} onOpenChange={setShowLogoutModal}>
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Cerrar sesión</AlertDialogTitle>
            <AlertDialogDescription>
              ¿Estás seguro de que deseas cerrar sesión? Tendrás que volver a iniciar sesión para acceder al sistema.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-xl">Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => { logout(); router.push("/"); setShowLogoutModal(false) }} className="bg-red-600 hover:bg-red-700 text-white rounded-xl">
              Cerrar sesión
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </SidebarProvider>
  )
}
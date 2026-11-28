"use client"

import type React from "react"
import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Loader2,
  User,
  Lock,
  ArrowLeft,
  GraduationCap,
  CheckCircle2,
  Eye,
  EyeOff,
  MapPin,
  BookOpen,
  CreditCard,
  UserPlus,
  Briefcase,
  Shield,
  ArrowRight,
  X,
  Check,
  ScanLine,
  Utensils,
  ClipboardCheck,
  Ticket,
} from "lucide-react"
import { checkIdType, validateLogin, changePassword } from "@/lib/auth-service"
import { useAuth } from "@/components/auth-provider"
import { useRouter } from "next/navigation"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import QRCode from "qrcode"
import Image from "next/image"
import { db } from "@/lib/firebase"
import { collection, query, where, onSnapshot } from "firebase/firestore"

type LoginStep = "id" | "password"

export function LoginNew() {
  const [step, setStep] = useState<LoginStep>("id")
  const [idNumber, setIdNumber] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)
  const [userType, setUserType] = useState<"admin" | "student" | "invitado" | null>(null)
  const [studentData, setStudentData] = useState<any>(null)
  const [showStudentModal, setShowStudentModal] = useState(false)
  const [qrCodeUrl, setQrCodeUrl] = useState("")
  const [successMessage, setSuccessMessage] = useState("")
  const [showChangePasswordModal, setShowChangePasswordModal] = useState(false)
  const [showQrPreview, setShowQrPreview] = useState(false)
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [changingPassword, setChangingPassword] = useState(false)
  const [changePasswordError, setChangePasswordError] = useState("")
  const [loggedUser, setLoggedUser] = useState<any>(null)
  const { login } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (studentData?.identificacion && showStudentModal) {
      const collectionName = studentData.esInvitado ? "invitados" : "personas"
      const studentQuery = query(
        collection(db, collectionName),
        where("identificacion", "==", studentData.identificacion),
      )
      const unsubscribe = onSnapshot(
        studentQuery,
        (querySnapshot) => {
          if (!querySnapshot.empty) {
            const docSnap = querySnapshot.docs[0]
            const updatedData = docSnap.data()
            const completeData = {
              ...updatedData,
              id: docSnap.id,
              identificacion: updatedData.identificacion,
              esInvitado: studentData.esInvitado,
            }
            setStudentData({ ...completeData })
          }
        },
        () => {},
      )
      return () => { unsubscribe() }
    }
  }, [studentData?.identificacion, showStudentModal, studentData?.esInvitado])

  useEffect(() => {
    if (studentData) {
      QRCode.toDataURL(studentData.identificacion, {
        width: 256,
        margin: 2,
        color: { dark: "#1a4a03", light: "#FFFFFF" },
        errorCorrectionLevel: "H",
      })
        .then((url) => setQrCodeUrl(url))
        .catch(() => {})
    }
  }, [studentData])

  const handleIdSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setLoading(true)
    try {
      const result = await checkIdType(idNumber)
      if (result.type === "none") {
        setError("Número de identificación no encontrado en el sistema")
        setLoading(false)
        return
      }
      if (result.type === "admin") {
        setUserType("admin")
        setStep("password")
      } else if (result.type === "student") {
        setUserType("student")
        setStudentData(result.userData)
        setShowStudentModal(true)
      } else if (result.type === "invitado") {
        setUserType("invitado")
        setStudentData(result.userData)
        setShowStudentModal(true)
      }
    } catch {
      setError("Error al verificar la identificación")
    } finally {
      setLoading(false)
    }
  }

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setLoading(true)
    try {
      const user = await validateLogin(idNumber, password)
      if (!user) {
        setError("Contraseña incorrecta")
        setLoading(false)
        return
      }
      if (user.hasDefaultPassword) {
        setLoggedUser(user)
        setShowChangePasswordModal(true)
        setLoading(false)
        return
      }
      login(user)
      const primaryRole = user.roles[0]
      const accessMessage =
        primaryRole === "administrador" ? "Acceso Administrador"
        : primaryRole === "operativo" ? "Acceso Operativo"
        : primaryRole === "bufete" ? "Acceso Bufete"
        : "Acceso concedido"
      setSuccessMessage(accessMessage)
      setLoading(false)
      setTimeout(() => router.push("/dashboard"), 1500)
    } catch {
      setError("Error al iniciar sesión")
      setLoading(false)
    }
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setChangePasswordError("")
    setChangingPassword(true)
    if (newPassword !== confirmPassword) { setChangePasswordError("Las contraseñas no coinciden"); setChangingPassword(false); return }
    if (newPassword.length < 6) { setChangePasswordError("La contraseña debe tener al menos 6 caracteres"); setChangingPassword(false); return }
    if (newPassword === "Uparsistem01-") { setChangePasswordError("No puedes usar la contraseña predeterminada del sistema"); setChangingPassword(false); return }
    try {
      if (loggedUser) {
        await changePassword(loggedUser.id, newPassword)
        const updatedUser = { ...loggedUser, hasDefaultPassword: false }
        login(updatedUser)
        const primaryRole = updatedUser.roles[0]
        const accessMessage =
          primaryRole === "administrador" ? "Acceso Administrador"
          : primaryRole === "operativo" ? "Acceso Operativo"
          : primaryRole === "bufete" ? "Acceso Bufete"
          : "Acceso concedido"
        setSuccessMessage(accessMessage)
        setShowChangePasswordModal(false)
        setChangingPassword(false)
        setTimeout(() => router.push("/dashboard"), 1500)
      }
    } catch {
      setChangePasswordError("Error al cambiar la contraseña. Intenta nuevamente")
      setChangingPassword(false)
    }
  }

  const handleBack = () => { setStep("id"); setPassword(""); setError(""); setUserType(null); setStudentData(null) }
  const calculateTotalCupos = () => { if (!studentData) return 0; if (studentData.esInvitado) return 1; return 2 + (studentData.cuposExtras || 0) }
  const calculateCuposDisponibles = () => { const t = calculateTotalCupos(); return Math.max(0, t - (studentData?.cuposConsumidos || 0)) }
  const calculateAcompanantes = () => { if (!studentData) return 0; if (studentData.esInvitado) return 0; return 1 + (studentData.cuposExtras || 0) }

  const studentAccent = studentData?.esInvitado
    ? {
        header: "bg-gradient-to-br from-sky-500 via-sky-600 to-blue-700",
        avatarBg: "bg-sky-50 text-sky-600 ring-1 ring-sky-100",
        softCard: "border-sky-200 bg-sky-50/60",
        tag: "border-sky-200 text-sky-700",
        icon: "from-sky-500 to-blue-600",
        tab: "from-sky-600 to-blue-700",
        qrPill: "bg-sky-50 text-sky-700",
        button: "from-sky-500 to-blue-600 shadow-sky-500/25",
      }
    : {
        header: "bg-gradient-to-br from-uparsistem-500 via-uparsistem-600 to-uparsistem-700",
        avatarBg: "bg-uparsistem-50 text-uparsistem-600 ring-1 ring-uparsistem-100",
        softCard: "border-uparsistem-200 bg-uparsistem-50/60",
        tag: "border-uparsistem-200 text-uparsistem-700",
        icon: "from-uparsistem-500 to-uparsistem-700",
        tab: "from-uparsistem-600 to-uparsistem-700",
        qrPill: "bg-uparsistem-50 text-uparsistem-700",
        button: "from-uparsistem-500 to-uparsistem-700 shadow-uparsistem-500/25",
      }

  return (
    <>
      <div className="min-h-screen flex items-center justify-center overflow-x-hidden bg-slate-50 p-4 sm:p-6">
        <div className="w-full max-w-md animate-login-entrance">
          <div className="bg-white rounded-3xl shadow-xl shadow-uparsistem-500/10 border border-slate-100 overflow-hidden">
            <div className="flex flex-col items-center gap-3 pt-8 pb-2 px-8">
              <div className="bg-uparsistem-50 p-3 rounded-2xl border border-uparsistem-100">
                <Image src="/images/logo1.png" alt="Logo Uparsistem" width={56} height={56} className="object-contain" />
              </div>
              <div className="text-center">
                <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Grados Uparsistem</h1>
                <p className="text-sm text-slate-400 mt-1">Información de grados</p>
              </div>
            </div>

            {/* Step Indicator */}
            {step === "password" && (
              <div className="flex items-center justify-center gap-4 pt-6 pb-4 px-8 animate-step-in">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-300">
                  <div className="flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold bg-uparsistem-600 text-white">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  </div>
                  <span>Identificación</span>
                </div>
                <div className="h-px w-8 bg-uparsistem-500" />
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <div className="flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold bg-uparsistem-600 text-white">2</div>
                  <span>Contraseña</span>
                </div>
              </div>
            )}

            {/* Form Container */}
            <div className="px-8 pb-10 space-y-6">
              {step === "id" && (
                <form onSubmit={handleIdSubmit} className="space-y-5 animate-step-in">
                  <div className="space-y-2">
                    <Label htmlFor="idNumber" className="text-sm font-medium text-slate-700">
                      Número de Identificación
                    </Label>
                    <div className="relative">
                      <User className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-300" />
                      <Input
                        id="idNumber"
                        type="text"
                        placeholder="Ej: 1234567890"
                        value={idNumber}
                        onChange={(e) => setIdNumber(e.target.value)}
                        className="pl-12 h-12 text-base border-slate-200 rounded-xl focus:ring-2 focus:ring-uparsistem-500/20 focus:border-uparsistem-500 transition-all"
                        required
                        disabled={loading}
                      />
                    </div>
                  </div>

                  {error && (
                    <div className="flex items-center gap-3 bg-red-50 text-red-700 border border-red-100 rounded-xl p-3.5 text-sm font-medium animate-step-in">
                      <div className="w-5 h-5 rounded-full bg-red-100 flex items-center justify-center shrink-0 text-red-500 text-xs font-bold">!</div>
                      {error}
                    </div>
                  )}

                  <Button
                    type="submit"
                    className="w-full h-12 text-base bg-uparsistem-600 hover:bg-uparsistem-700 text-white font-semibold rounded-xl shadow-lg shadow-uparsistem-500/20 transition-all duration-200 active:scale-[0.98]"
                    disabled={loading || !idNumber}
                  >
                    {loading ? (
                      <><Loader2 className="mr-2 h-5 w-5 animate-spin" />Verificando...</>
                    ) : (
                      <>Continuar<ArrowRight className="ml-2 h-5 w-5" /></>
                    )}
                  </Button>
                </form>
              )}

              {step === "password" && (
                <form onSubmit={handlePasswordSubmit} className="space-y-5 animate-step-in">
                  <div className="space-y-2">
                    <Label htmlFor="password" className="text-sm font-medium text-slate-700">
                      Contraseña
                    </Label>
                    <div className="relative">
                      <Lock className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-300" />
                      <Input
                        id="password"
                        type={showPassword ? "text" : "password"}
                        placeholder="Ingresa tu contraseña"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="pl-12 pr-12 h-12 text-base border-slate-200 rounded-xl focus:ring-2 focus:ring-uparsistem-500/20 focus:border-uparsistem-500 transition-all"
                        required
                        disabled={loading || !!successMessage}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                        disabled={loading || !!successMessage}
                      >
                        {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                      </button>
                    </div>
                  </div>

                  {error && (
                    <div className="flex items-center gap-3 bg-red-50 text-red-700 border border-red-100 rounded-xl p-3.5 text-sm font-medium animate-step-in">
                      <div className="w-5 h-5 rounded-full bg-red-100 flex items-center justify-center shrink-0 text-red-500 text-xs font-bold">!</div>
                      {error}
                    </div>
                  )}

                  {successMessage && (
                    <div className="flex items-center gap-3 bg-uparsistem-50 text-uparsistem-700 border border-uparsistem-100 rounded-xl p-3.5 text-sm font-semibold animate-step-in">
                      <CheckCircle2 className="h-5 w-5 shrink-0" />
                      {successMessage}
                    </div>
                  )}

                  <div className="space-y-3">
                    <Button
                      type="submit"
                      className="w-full h-12 text-base bg-uparsistem-600 hover:bg-uparsistem-700 text-white font-semibold rounded-xl shadow-lg shadow-uparsistem-500/20 transition-all duration-200 active:scale-[0.98]"
                      disabled={loading || !password || !!successMessage}
                    >
                      {loading ? (
                        <><Loader2 className="mr-2 h-5 w-5 animate-spin" />Iniciando sesión...</>
                      ) : successMessage ? (
                        <><CheckCircle2 className="mr-2 h-5 w-5" />Redirigiendo...</>
                      ) : (
                        <>Iniciar Sesión<ArrowRight className="ml-2 h-5 w-5" /></>
                      )}
                    </Button>
                    <button
                      type="button"
                      onClick={handleBack}
                      disabled={!!successMessage}
                      className="w-full h-12 text-sm font-semibold text-slate-500 hover:text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl transition-all duration-200 flex items-center justify-center gap-2"
                    >
                      <ArrowLeft className="h-4 w-4" />Volver
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>

          <p className="text-center text-xs text-slate-400 mt-6">© {new Date().getFullYear()} Uparsistem. Todos los derechos reservados.</p>
        </div>
      </div>

      {/* ====== Student/Invitado Modal ====== */}
      <Dialog open={showStudentModal} onOpenChange={setShowStudentModal}>
        <DialogContent className="w-[calc(100vw_-_1rem)] max-w-[420px] gap-0 p-0 bg-white rounded-3xl sm:rounded-3xl shadow-2xl border-slate-100 overflow-y-auto overflow-x-hidden max-h-[90dvh] max-sm:inset-0 max-sm:h-[100dvh] max-sm:max-h-[100dvh] max-sm:w-screen max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-none max-sm:border-0">
          <DialogHeader className={`relative overflow-hidden rounded-t-3xl border-0 px-4 pb-10 pt-4 text-white ${studentAccent.header}`}>
            <div aria-hidden className="pointer-events-none absolute -right-10 -top-12 size-40 rounded-full bg-white/10" />
            <div aria-hidden className="pointer-events-none absolute -left-8 top-10 size-24 rounded-full bg-black/5" />
            <div aria-hidden className="pointer-events-none absolute -bottom-16 right-6 size-40 rounded-full bg-black/10" />

            <div className="relative flex items-center gap-3">
              <div className="relative shrink-0">
                <div className="flex size-12 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/30">
                  {studentData?.esInvitado ? <UserPlus className="size-6" /> : <GraduationCap className="size-6" />}
                </div>
                <span className="absolute -bottom-1 -right-1 flex size-5 items-center justify-center rounded-full bg-white text-uparsistem-600 ring-2 ring-uparsistem-500">
                  <Check className="size-3" strokeWidth={3} />
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <DialogTitle className="text-left text-lg font-extrabold tracking-tight sm:text-xl">
                  {studentData?.esInvitado ? "Invitado Verificado" : "Graduando Verificado"}
                </DialogTitle>
                <DialogDescription className="mt-0.5 text-left text-xs text-white/80">
                  {studentData?.esInvitado ? "Información del invitado al evento" : "Información y estado de cupos"}
                </DialogDescription>
              </div>
              <div className="hidden size-11 shrink-0 items-center justify-center rounded-full bg-white/15 ring-2 ring-white/40 sm:flex">
                <Check className="size-6" strokeWidth={3} />
              </div>
            </div>
          </DialogHeader>

          {studentData && (
            <div className="relative -mt-5 min-w-0 rounded-t-3xl bg-white px-4 pb-4 pt-5">
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className={`flex size-14 shrink-0 items-center justify-center rounded-full ${studentAccent.avatarBg}`}>
                    {studentData.esInvitado ? <UserPlus className="size-7" /> : <User className="size-7" />}
                  </div>
                  <div className="h-10 w-px shrink-0 bg-slate-200" />
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-base font-extrabold uppercase leading-tight text-slate-900 sm:text-lg">
                      {studentData.nombre}
                    </p>
                    <span className="mt-1 inline-flex max-w-full items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                      <CreditCard className="size-3 shrink-0" />
                      <span className="break-all">ID: {studentData.identificacion}</span>
                    </span>
                  </div>
                </div>

                <div className={`relative rounded-2xl border p-3 ${studentAccent.softCard}`}>
                  <span className={`absolute -top-2.5 left-3 rounded-full border bg-white px-2 py-0.5 text-[10px] font-semibold ${studentAccent.tag}`}>
                    {studentData.esInvitado ? "Puesto" : "Programa Académico"}
                  </span>
                  <div className="mt-2 flex items-center gap-3">
                    <div className={`flex size-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-sm ${studentAccent.icon}`}>
                      {studentData.esInvitado ? <Briefcase className="size-5" /> : <BookOpen className="size-5" />}
                    </div>
                    <p className="min-w-0 flex-1 break-words text-sm font-bold leading-snug text-slate-900">
                      {studentData.esInvitado ? studentData.puesto || "No especificado" : studentData.programa}
                    </p>
                  </div>
                </div>

                {!studentData.esInvitado && studentData.puesto && (
                  <div className="flex overflow-hidden rounded-2xl border-2 border-uparsistem-400 bg-white shadow-sm">
                    <div className="flex items-center gap-2 bg-gradient-to-br from-sky-600 to-blue-500 px-3 py-2.5 text-white">
                      <MapPin className="size-5 shrink-0" />
                      <div className="text-xs font-bold leading-tight">
                        <p>Puesto</p>
                        <p>Asignado</p>
                      </div>
                    </div>
                    <div className="flex min-w-0 flex-1 items-center justify-center px-4 py-2">
                      <p className="truncate text-2xl font-extrabold tracking-tight text-uparsistem-700">{studentData.puesto}</p>
                    </div>
                  </div>
                )}

                {qrCodeUrl && (
                  <div className="flex flex-col items-center">
                    <button type="button" onClick={() => setShowQrPreview(true)} className="relative rounded-2xl bg-white p-2">
                      <span aria-hidden className="pointer-events-none absolute left-0 top-0 size-4 rounded-tl-lg border-l-2 border-t-2 border-uparsistem-400" />
                      <span aria-hidden className="pointer-events-none absolute right-0 top-0 size-4 rounded-tr-lg border-r-2 border-t-2 border-uparsistem-400" />
                      <span aria-hidden className="pointer-events-none absolute bottom-0 left-0 size-4 rounded-bl-lg border-b-2 border-l-2 border-uparsistem-400" />
                      <span aria-hidden className="pointer-events-none absolute bottom-0 right-0 size-4 rounded-br-lg border-b-2 border-r-2 border-uparsistem-400" />
                      <img src={qrCodeUrl} alt="QR Code" className="size-28 rounded-lg" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowQrPreview(true)}
                      className={`mt-2 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold ${studentAccent.qrPill}`}
                    >
                      <ScanLine className="size-3.5" /> Toca para ampliar el QR
                    </button>
                    <p className="mt-1 text-[11px] text-slate-400">Presenta en la entrada o el bufete</p>
                  </div>
                )}

                <div className="relative mt-1 rounded-2xl border border-slate-200 bg-white p-3 pt-4">
                  <div className={`absolute -top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r px-2.5 py-1 text-[11px] font-bold text-white shadow-sm ${studentAccent.tab}`}>
                    <Utensils className="size-3.5" /> Estado de Bufete
                  </div>
                  <div className="mt-2 grid min-w-0 grid-cols-3 gap-2">
                    <div className="min-w-0 rounded-xl bg-sky-50 p-2 text-center ring-1 ring-sky-100">
                      <GraduationCap className="mx-auto size-4 text-sky-600" />
                      <p className="mt-1 text-[10px] font-medium leading-tight text-slate-500 break-words">
                        {studentData.esInvitado ? "Cupo Único" : "Grad. + Acomp."}
                      </p>
                      <p className="mt-0.5 text-xl font-extrabold text-slate-900">
                        {studentData.esInvitado ? "1" : `1+${calculateAcompanantes()}`}
                      </p>
                    </div>
                    <div className="min-w-0 rounded-xl bg-rose-50 p-2 text-center ring-1 ring-rose-100">
                      <ClipboardCheck className="mx-auto size-4 text-rose-500" />
                      <p className="mt-1 text-[10px] font-medium leading-tight text-slate-500 break-words">Consumidos</p>
                      <p className="mt-0.5 text-xl font-extrabold text-rose-500">{studentData.cuposConsumidos || 0}</p>
                    </div>
                    <div className="min-w-0 rounded-xl bg-emerald-50 p-2 text-center ring-1 ring-emerald-100">
                      <Ticket className="mx-auto size-4 text-emerald-600" />
                      <p className="mt-1 text-[10px] font-medium leading-tight text-slate-500 break-words">Disponibles</p>
                      <p className="mt-0.5 text-xl font-extrabold text-emerald-600">{calculateCuposDisponibles()}</p>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center gap-2">
                    <span className="shrink-0 text-[11px] font-medium text-slate-500">Uso de cupos</span>
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="h-full rounded-full bg-uparsistem-500 transition-all duration-500"
                        style={{ width: `${Math.min(100, ((studentData.cuposConsumidos || 0) / calculateTotalCupos()) * 100)}%` }}
                      />
                    </div>
                    <span className="shrink-0 rounded-full border border-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                      {studentData.cuposConsumidos || 0} / {calculateTotalCupos()}
                    </span>
                  </div>
                </div>

                <Button
                  onClick={() => { setShowStudentModal(false); setStudentData(null); setIdNumber(""); setQrCodeUrl("") }}
                  className={`h-11 w-full rounded-full bg-gradient-to-r text-sm font-bold text-white shadow-lg transition-all duration-200 active:scale-[0.98] ${studentAccent.button}`}
                >
                  <X className="mr-1.5 size-4" /> Cerrar
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ====== Change Password Modal ====== */}
      <Dialog open={showChangePasswordModal} onOpenChange={() => {}}>
        <DialogContent className="sm:max-w-[420px] bg-white rounded-2xl shadow-xl border-slate-100" onInteractOutside={(e) => e.preventDefault()}>
          <DialogHeader>
            <div className="flex flex-col items-center gap-4 mb-2 text-center">
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-100">
                <Shield className="w-6 h-6 text-amber-600" />
              </div>
              <div>
                <DialogTitle className="text-xl font-bold text-slate-900 tracking-tight">Cambio de Contraseña</DialogTitle>
                <DialogDescription className="text-sm text-slate-500 mt-1">
                  Debes cambiar tu contraseña predeterminada antes de continuar
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <form onSubmit={handleChangePassword} className="space-y-4 py-2">
            {changePasswordError && (
              <div className="flex items-center gap-3 bg-red-50 text-red-700 border border-red-100 rounded-xl p-3.5 text-sm font-medium">
                <div className="w-5 h-5 rounded-full bg-red-100 flex items-center justify-center shrink-0 text-red-500 text-xs font-bold">!</div>
                {changePasswordError}
              </div>
            )}
            {successMessage && (
              <div className="flex items-center gap-3 bg-uparsistem-50 text-uparsistem-700 border border-uparsistem-100 rounded-xl p-3.5 text-sm font-semibold">
                <CheckCircle2 className="h-5 w-5 shrink-0" />
                {successMessage}
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="newPassword" className="text-sm font-medium text-slate-700">Nueva Contraseña</Label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-300" />
                <Input id="newPassword" type={showNewPassword ? "text" : "password"} placeholder="••••••••" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="pl-11 pr-11 h-11 border-slate-200 rounded-xl focus:ring-2 focus:ring-uparsistem-500/20 focus:border-uparsistem-500 transition-all" required disabled={changingPassword || !!successMessage} minLength={6} />
                <button type="button" onClick={() => setShowNewPassword(!showNewPassword)} className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600" disabled={changingPassword || !!successMessage}>
                  {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="confirmPassword" className="text-sm font-medium text-slate-700">Confirmar Nueva Contraseña</Label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-300" />
                <Input id="confirmPassword" type={showConfirmPassword ? "text" : "password"} placeholder="••••••••" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="pl-11 pr-11 h-11 border-slate-200 rounded-xl focus:ring-2 focus:ring-uparsistem-500/20 focus:border-uparsistem-500 transition-all" required disabled={changingPassword || !!successMessage} minLength={6} />
                <button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)} className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600" disabled={changingPassword || !!successMessage}>
                  {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-bold text-slate-900 mb-2">Requisitos de seguridad</p>
              <ul className="text-xs text-slate-500 space-y-1">
                <li className="flex items-center gap-2"><div className="w-1 h-1 rounded-full bg-slate-400" />Mínimo 6 caracteres</li>
                <li className="flex items-center gap-2"><div className="w-1 h-1 rounded-full bg-slate-400" />No puede ser la contraseña predeterminada</li>
                <li className="flex items-center gap-2"><div className="w-1 h-1 rounded-full bg-slate-400" />Debe ser diferente a tu contraseña actual</li>
              </ul>
            </div>

            <Button type="submit" className="w-full h-12 bg-uparsistem-600 hover:bg-uparsistem-700 text-white font-semibold rounded-xl shadow-lg shadow-uparsistem-500/20 transition-all duration-200 active:scale-[0.98]" disabled={changingPassword || !!successMessage}>
              {changingPassword ? (
                <><Loader2 className="mr-2 h-5 w-5 animate-spin" />Cambiando contraseña...</>
              ) : successMessage ? (
                <><CheckCircle2 className="mr-2 h-5 w-5" />Redirigiendo...</>
              ) : (
                "Cambiar Contraseña"
              )}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* ====== QR Preview ====== */}
      <Dialog open={showQrPreview} onOpenChange={setShowQrPreview}>
        <DialogContent className="w-[calc(100vw_-_2rem)] max-w-[360px] overflow-x-hidden bg-white rounded-2xl shadow-xl border-slate-100 p-6">
          <DialogHeader>
            <DialogTitle className="text-center text-lg font-bold text-slate-900">Código QR</DialogTitle>
            <DialogDescription className="text-center text-sm text-slate-500">
              {studentData?.nombre} — {studentData?.identificacion}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col items-center py-2">
            {qrCodeUrl && (
              <div className="p-3 bg-white rounded-2xl border-2 border-slate-200 shadow-sm">
                <img src={qrCodeUrl} alt="QR Code" className="w-56 h-56 sm:w-64 sm:h-64 cursor-pointer" onClick={() => setShowQrPreview(false)} />
              </div>
            )}
            <p className="mt-3 text-xs font-semibold text-slate-400 uppercase tracking-wider text-center">Presenta este QR en la entrada o el bufete</p>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
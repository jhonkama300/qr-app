"use client"

import type React from "react"
import { createContext, useContext, useCallback } from "react"
import { collection, query, where, getDocs, addDoc, updateDoc, doc, getDoc, setDoc } from "firebase/firestore"
import { db } from "@/lib/firebase"
import type { MealInventory } from "@/lib/firestore-service"
import { consumeTableMeal, getTableMealInventory } from "@/lib/firestore-service"

interface Student {
  id: string
  puesto: string
  identificacion: string
  nombre: string
  programa: string
  cuposExtras: number
  cuposConsumidos?: number
}

export interface AccessLog {
  identificacion: string
  timestamp: string
  status: "granted" | "denied" | "q10_success" | "q10_failed"
  details?: string
  source?: "direct" | "q10" | "manual"
  grantedByUserId?: string
  grantedByUserName?: string
  grantedByUserEmail?: string
  grantedByUserRole?: string
  mesaUsada?: number
}

interface UserInfo {
  userId?: string
  userName?: string
  userEmail?: string
  userRole?: string
  mesaAsignada?: number
}

interface StudentStoreContextType {
  getStudentById: (id: string) => Promise<Student | null>
  markStudentAccess: (
    id: string,
    granted: boolean,
    details?: string,
    source?: "direct" | "q10" | "manual",
    userInfo?: UserInfo,
    quantity?: number,
  ) => Promise<void>
  markQ10Access: (
    id: string,
    status: "q10_success" | "q10_failed",
    details?: string,
    source?: "direct" | "q10" | "manual",
    userInfo?: UserInfo,
  ) => Promise<void>
  checkIfAlreadyScanned: (identificacion: string) => Promise<boolean>
  validateMesaAccess: (
    identificacion: string,
    mesaRequerida: number,
  ) => Promise<{ valid: boolean; message: string; noAccessLog?: boolean; student?: Student; cuposDisponibles?: number; cuposTotales?: number }>
  checkMesaStatus: (mesaNumero: number) => Promise<boolean>
  checkAccessGranted: (identificacion: string) => Promise<boolean>
  getMealInventory: () => Promise<MealInventory>
  decrementMealInventory: (quantity?: number) => Promise<boolean>
  isSystemUser: (identificacion: string) => Promise<boolean>
}

const StudentStoreContext = createContext<StudentStoreContextType | undefined>(undefined)

export const useStudentStoreContext = () => {
  const context = useContext(StudentStoreContext)
  if (!context) {
    throw new Error("useStudentStoreContext must be used within a StudentStoreProvider")
  }
  return context
}

export function StudentStoreProvider({ children }: { children: React.ReactNode }) {
  const getMealInventory = useCallback(async (): Promise<MealInventory> => {
    try {
      const inventoryRef = doc(db, "config", "meal_inventory")
      const inventorySnap = await getDoc(inventoryRef)

      if (inventorySnap.exists()) {
        return inventorySnap.data() as MealInventory
      } else {
        const defaultInventory: MealInventory = {
          totalComidas: 2400,
          comidasConsumidas: 0,
          comidasDisponibles: 2400,
          fechaActualizacion: new Date().toISOString(),
        }
        await setDoc(inventoryRef, defaultInventory)
        return defaultInventory
      }
    } catch (error) {
      
      throw error
    }
  }, [])

  const decrementMealInventory = useCallback(async (quantity: number = 1): Promise<boolean> => {
    try {
      const inventoryRef = doc(db, "config", "meal_inventory")
      const currentInventory = await getMealInventory()

      if (currentInventory.comidasDisponibles < quantity) {
        
        return false
      }

      const updatedInventory: MealInventory = {
        totalComidas: currentInventory.totalComidas,
        comidasConsumidas: currentInventory.comidasConsumidas + quantity,
        comidasDisponibles: currentInventory.comidasDisponibles - quantity,
        fechaActualizacion: new Date().toISOString(),
      }

      await setDoc(inventoryRef, updatedInventory)
      
      return true
    } catch (error) {
      
      return false
    }
  }, [getMealInventory])

  const checkMesaStatus = useCallback(async (mesaNumero: number): Promise<boolean> => {
    try {
      const mesasQuery = query(collection(db, "mesas_config"), where("numero", "==", mesaNumero))
      const mesasSnapshot = await getDocs(mesasQuery)

      if (mesasSnapshot.empty) {
        return false // Mesa no encontrada, considerarla inactiva
      }

      const mesaData = mesasSnapshot.docs[0].data()
      return mesaData.activa === true
    } catch (error) {
      
      return false
    }
  }, [])

  const checkIfAlreadyScanned = useCallback(async (identificacion: string): Promise<boolean> => {
    try {
      
      const q = query(
        collection(db, "access_logs"),
        where("identificacion", "==", identificacion),
        where("status", "==", "granted"),
      )
      const querySnapshot = await getDocs(q)

      const alreadyScanned = !querySnapshot.empty
      
      return alreadyScanned
    } catch (error) {
      
      return false
    }
  }, [])

  const getStudentById = useCallback(async (identificacion: string): Promise<Student | null> => {
    try {
      
      const q = query(collection(db, "personas"), where("identificacion", "==", identificacion))
      const querySnapshot = await getDocs(q)

      if (querySnapshot.empty) {
        
        return null
      }

      const doc = querySnapshot.docs[0]
      const studentData = doc.data()
      
      return {
        id: doc.id, // Firestore document ID
        puesto: studentData.puesto,
        identificacion: studentData.identificacion,
        nombre: studentData.nombre,
        programa: studentData.programa,
        cuposExtras: studentData.cuposExtras,
        cuposConsumidos: studentData.cuposConsumidos || 0, // Incluir cupos consumidos
      } as Student
    } catch (error) {
      
      return null
    }
  }, [])

  const checkAccessGranted = useCallback(async (identificacion: string): Promise<boolean> => {
    try {
      
      const q = query(
        collection(db, "access_logs"),
        where("identificacion", "==", identificacion),
        where("status", "==", "granted"),
      )
      const querySnapshot = await getDocs(q)

      const hasAccess = !querySnapshot.empty
      
      return hasAccess
    } catch (error) {
      
      return false
    }
  }, [])

  const validateMesaAccess = useCallback(
    async (
      identificacion: string,
      mesaRequerida: number,
    ): Promise<{ valid: boolean; message: string; noAccessLog?: boolean; student?: Student; cuposDisponibles?: number; cuposTotales?: number }> => {
      try {
        // Las 5 verificaciones son independientes: se ejecutan en paralelo para
        // no sumar 5 viajes a Firestore uno tras otro (causa del "validando...").
        const [hasEventAccess, mesaActiva, tableInventory, inventory, student] = await Promise.all([
          checkAccessGranted(identificacion),
          checkMesaStatus(mesaRequerida),
          getTableMealInventory(mesaRequerida),
          getMealInventory(),
          getStudentById(identificacion),
        ])

        if (!hasEventAccess) {
          return {
            valid: false,
            message: `❌ Estudiante sin acceso al evento. Debe registrarse primero con el rol Operativo.`,
            noAccessLog: true,
          }
        }

        if (!mesaActiva) {
          return {
            valid: false,
            message: `La Mesa ${mesaRequerida} está inactiva`,
          }
        }

        if (tableInventory && tableInventory.comidasDisponibles <= 0) {
          return {
            valid: false,
            message: `⚠️ La Mesa ${mesaRequerida} no tiene comidas disponibles`,
          }
        }

        if (inventory.comidasDisponibles <= 0) {
          return {
            valid: false,
            message: `⚠️ No hay comidas disponibles en el inventario global`,
          }
        }

        if (!student) {
          return { valid: false, message: "Estudiante no encontrado" }
        }

        const cuposTotales = 2 + student.cuposExtras
        const cuposConsumidos = student.cuposConsumidos || 0
        const cuposDisponibles = cuposTotales - cuposConsumidos

        if (cuposDisponibles <= 0) {
          return {
            valid: false,
            message: `❌ Se acabaron los cupos. Ya consumió todas sus ${cuposTotales} comidas`,
          }
        }

        return {
          valid: true,
          message: `Cupos disponibles: ${cuposDisponibles} de ${cuposTotales}`,
          student,
          cuposDisponibles,
          cuposTotales,
        }
      } catch (error) {
        
        return { valid: false, message: "Error al validar el acceso" }
      }
    },
    [getStudentById, checkMesaStatus, getMealInventory, checkAccessGranted],
  )

  const markStudentAccess = useCallback(
    async (
      identificacion: string,
      granted: boolean,
      details?: string,
      source?: "direct" | "q10" | "manual",
      userInfo?: UserInfo,
      quantity: number = 1,
    ) => {
      try {
        

        const shouldConsumeCupo =
          userInfo?.userRole === "bufete" && userInfo?.mesaAsignada !== undefined && userInfo?.mesaAsignada !== null

        if (granted && shouldConsumeCupo) {
          // El estudiante se puede consultar en paralelo con el consumo de mesa/inventario.
          const studentPromise = getStudentById(identificacion)

          const tableSuccess = await consumeTableMeal(userInfo.mesaAsignada!, quantity)
          if (!tableSuccess) {
            void studentPromise
            throw new Error(`No hay suficientes comidas en la Mesa ${userInfo.mesaAsignada}`)
          }

          const inventorySuccess = await decrementMealInventory(quantity)
          if (!inventorySuccess) {
            throw new Error("No se pudo actualizar el inventario global de comidas")
          }

          const student = await studentPromise
          if (student) {
            const cuposConsumidos = (student.cuposConsumidos || 0) + quantity
            await updateDoc(doc(db, "personas", student.id), {
              cuposConsumidos: cuposConsumidos,
            })
            
          }
        } else if (granted && !shouldConsumeCupo) {
          
        }

        if (granted) {
          const log: AccessLog = {
            identificacion,
            timestamp: new Date().toISOString(),
            status: "granted",
            details: details || "Acceso concedido",
            source: source || "direct",
            grantedByUserId: userInfo?.userId || "unknown",
            grantedByUserName: userInfo?.userName || "Usuario desconocido",
            grantedByUserEmail: userInfo?.userEmail || "sin-email@sistema.com",
            grantedByUserRole: userInfo?.userRole || "Usuario",
          }

          if (userInfo?.mesaAsignada !== undefined && userInfo?.mesaAsignada !== null) {
            log.mesaUsada = userInfo.mesaAsignada
          }

          
          await addDoc(collection(db, "access_logs"), log)
          
        } else {
          const hasAccessGranted = await checkAccessGranted(identificacion)
          if (!hasAccessGranted) {
            const log: AccessLog = {
              identificacion,
              timestamp: new Date().toISOString(),
              status: "denied",
              details: details || "Acceso denegado",
              source: source || "direct",
              grantedByUserId: userInfo?.userId || "unknown",
              grantedByUserName: userInfo?.userName || "Usuario desconocido",
              grantedByUserEmail: userInfo?.userEmail || "sin-email@sistema.com",
              grantedByUserRole: userInfo?.userRole || "Usuario",
            }

            if (userInfo?.mesaAsignada !== undefined && userInfo?.mesaAsignada !== null) {
              log.mesaUsada = userInfo.mesaAsignada
            }

            
            await addDoc(collection(db, "access_logs"), log)
          } else {
            
          }
        }
      } catch (error) {
        
        throw error
      }
    },
    [getStudentById, checkAccessGranted, decrementMealInventory],
  )

  const markQ10Access = useCallback(
    async (
      identificacion: string,
      status: "q10_success" | "q10_failed",
      details?: string,
      source?: "direct" | "q10" | "manual",
      userInfo?: UserInfo,
    ) => {
      try {
        const log: AccessLog = {
          identificacion,
          timestamp: new Date().toISOString(),
          status,
          details: details || (status === "q10_success" ? "Validación Q10 exitosa" : "Validación Q10 fallida"),
          source: source || "q10",
          grantedByUserId: userInfo?.userId || "unknown",
          grantedByUserName: userInfo?.userName || "Usuario desconocido",
          grantedByUserEmail: userInfo?.userEmail || "sin-email@sistema.com",
          grantedByUserRole: userInfo?.userRole || "Usuario",
        }

        if (userInfo?.mesaAsignada !== undefined && userInfo?.mesaAsignada !== null) {
          log.mesaUsada = userInfo.mesaAsignada
        }

        
        await addDoc(collection(db, "access_logs"), log)
        
      } catch (error) {
        
        throw error
      }
    },
    [],
  )

  const isSystemUser = useCallback(async (identificacion: string): Promise<boolean> => {
    try {
      
      const q = query(collection(db, "users"), where("idNumber", "==", identificacion))
      const querySnapshot = await getDocs(q)

      const isUser = !querySnapshot.empty
      
      return isUser
    } catch (error) {
      
      return false
    }
  }, [])

  return (
    <StudentStoreContext.Provider
      value={{
        getStudentById,
        markStudentAccess,
        markQ10Access,
        checkIfAlreadyScanned,
        validateMesaAccess,
        checkMesaStatus,
        checkAccessGranted,
        getMealInventory,
        decrementMealInventory,
        isSystemUser,
      }}
    >
      {children}
    </StudentStoreContext.Provider>
  )
}

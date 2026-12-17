export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      analisis_cuadrantes: {
        Row: {
          atleta_id: string
          biela_mm: number
          cadencia_umbral: number
          creado_en: string
          esfuerzo_5min: boolean | null
          fecha: string
          fin_s: number
          ftp: number
          id: string
          imagen: string | null
          inicio_s: number
          notas: string | null
          potencia_media: number | null
          protocolo: string | null
          q1: number
          q2: number
          q3: number
          q4: number
          referencia_id: string | null
          segundos_pedaleando: number
          test_id: string | null
          tipo: string
        }
        ComputedFields: never
        Insert: {
          atleta_id: string
          biela_mm: number
          cadencia_umbral: number
          creado_en?: string
          esfuerzo_5min?: boolean | null
          fecha: string
          fin_s: number
          ftp: number
          id?: string
          imagen?: string | null
          inicio_s: number
          notas?: string | null
          potencia_media?: number | null
          protocolo?: string | null
          q1: number
          q2: number
          q3: number
          q4: number
          referencia_id?: string | null
          segundos_pedaleando: number
          test_id?: string | null
          tipo: string
        }
        Update: {
          atleta_id?: string
          biela_mm?: number
          cadencia_umbral?: number
          creado_en?: string
          esfuerzo_5min?: boolean | null
          fecha?: string
          fin_s?: number
          ftp?: number
          id?: string
          imagen?: string | null
          inicio_s?: number
          notas?: string | null
          potencia_media?: number | null
          protocolo?: string | null
          q1?: number
          q2?: number
          q3?: number
          q4?: number
          referencia_id?: string | null
          segundos_pedaleando?: number
          test_id?: string | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "analisis_cuadrantes_atleta_id_fkey"
            columns: ["atleta_id"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analisis_cuadrantes_referencia_id_fkey"
            columns: ["referencia_id"]
            isOneToOne: false
            referencedRelation: "analisis_cuadrantes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analisis_cuadrantes_test_id_fkey"
            columns: ["test_id"]
            isOneToOne: false
            referencedRelation: "test_atleta"
            referencedColumns: ["id"]
          },
        ]
      }
      atleta: {
        Row: {
          actualizado_en: string
          autorizacion_datos: boolean
          biela_mm: number | null
          contacto: string | null
          contacto_emergencia_nombre: string | null
          contacto_emergencia_telefono: string | null
          creado_en: string
          disciplina_principal: string | null
          eps: string | null
          estado: string
          fecha_autorizacion: string | null
          fecha_base_cobro: string
          fecha_inicio: string
          fecha_nacimiento: string | null
          id: string
          nivel: string | null
          nombre: string
          notas: string | null
          sexo: string | null
        }
        ComputedFields: never
        Insert: {
          actualizado_en?: string
          autorizacion_datos?: boolean
          biela_mm?: number | null
          contacto?: string | null
          contacto_emergencia_nombre?: string | null
          contacto_emergencia_telefono?: string | null
          creado_en?: string
          disciplina_principal?: string | null
          eps?: string | null
          estado?: string
          fecha_autorizacion?: string | null
          fecha_base_cobro: string
          fecha_inicio: string
          fecha_nacimiento?: string | null
          id?: string
          nivel?: string | null
          nombre: string
          notas?: string | null
          sexo?: string | null
        }
        Update: {
          actualizado_en?: string
          autorizacion_datos?: boolean
          biela_mm?: number | null
          contacto?: string | null
          contacto_emergencia_nombre?: string | null
          contacto_emergencia_telefono?: string | null
          creado_en?: string
          disciplina_principal?: string | null
          eps?: string | null
          estado?: string
          fecha_autorizacion?: string | null
          fecha_base_cobro?: string
          fecha_inicio?: string
          fecha_nacimiento?: string | null
          id?: string
          nivel?: string | null
          nombre?: string
          notas?: string | null
          sexo?: string | null
        }
        Relationships: []
      }
      carrera: {
        Row: {
          atleta_id: string
          clima: string | null
          creado_en: string
          distancia: string | null
          estado: string
          fecha: string
          id: string
          lugar: string | null
          nombre: string
          notas: string | null
          nutricion: string | null
          objetivo_previo: string | null
          posicion_categoria: number | null
          posicion_general: number | null
          resultado: string | null
          terreno: string | null
          tipo: string | null
        }
        ComputedFields: never
        Insert: {
          atleta_id: string
          clima?: string | null
          creado_en?: string
          distancia?: string | null
          estado?: string
          fecha: string
          id?: string
          lugar?: string | null
          nombre: string
          notas?: string | null
          nutricion?: string | null
          objetivo_previo?: string | null
          posicion_categoria?: number | null
          posicion_general?: number | null
          resultado?: string | null
          terreno?: string | null
          tipo?: string | null
        }
        Update: {
          atleta_id?: string
          clima?: string | null
          creado_en?: string
          distancia?: string | null
          estado?: string
          fecha?: string
          id?: string
          lugar?: string | null
          nombre?: string
          notas?: string | null
          nutricion?: string | null
          objetivo_previo?: string | null
          posicion_categoria?: number | null
          posicion_general?: number | null
          resultado?: string | null
          terreno?: string | null
          tipo?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "carrera_atleta_id_fkey"
            columns: ["atleta_id"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
        ]
      }
      carrera_segmento: {
        Row: {
          carrera_id: string
          id: string
          segmento: string
          tiempo: string
        }
        ComputedFields: never
        Insert: {
          carrera_id: string
          id?: string
          segmento: string
          tiempo: string
        }
        Update: {
          carrera_id?: string
          id?: string
          segmento?: string
          tiempo?: string
        }
        Relationships: [
          {
            foreignKeyName: "carrera_segmento_carrera_id_fkey"
            columns: ["carrera_id"]
            isOneToOne: false
            referencedRelation: "carrera"
            referencedColumns: ["id"]
          },
        ]
      }
      ciclo_cobro: {
        Row: {
          atleta_id: string
          creado_en: string
          en_pausa: boolean
          estado: string
          fecha_vencimiento: string
          id: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          atleta_id: string
          creado_en?: string
          en_pausa?: boolean
          estado?: string
          fecha_vencimiento: string
          id?: string
          valor: number
        }
        Update: {
          atleta_id?: string
          creado_en?: string
          en_pausa?: boolean
          estado?: string
          fecha_vencimiento?: string
          id?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "ciclo_cobro_atleta_id_fkey"
            columns: ["atleta_id"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
        ]
      }
      invitacion: {
        Row: {
          atleta_id: string | null
          creada_en: string
          estado: string
          id: string
          nombre: string | null
          respondida_en: string | null
          respuestas: Json | null
          token_hash: string
          vence_en: string
        }
        ComputedFields: never
        Insert: {
          atleta_id?: string | null
          creada_en?: string
          estado?: string
          id?: string
          nombre?: string | null
          respondida_en?: string | null
          respuestas?: Json | null
          token_hash: string
          vence_en: string
        }
        Update: {
          atleta_id?: string | null
          creada_en?: string
          estado?: string
          id?: string
          nombre?: string | null
          respondida_en?: string | null
          respuestas?: Json | null
          token_hash?: string
          vence_en?: string
        }
        Relationships: [
          {
            foreignKeyName: "invitacion_atleta_id_fkey"
            columns: ["atleta_id"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
        ]
      }
      lesion: {
        Row: {
          atleta_id: string
          creado_en: string
          descripcion: string | null
          estado: string
          fecha: string | null
          id: string
          notas: string | null
          zona: string
        }
        ComputedFields: never
        Insert: {
          atleta_id: string
          creado_en?: string
          descripcion?: string | null
          estado?: string
          fecha?: string | null
          id?: string
          notas?: string | null
          zona: string
        }
        Update: {
          atleta_id?: string
          creado_en?: string
          descripcion?: string | null
          estado?: string
          fecha?: string | null
          id?: string
          notas?: string | null
          zona?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesion_atleta_id_fkey"
            columns: ["atleta_id"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
        ]
      }
      medida_atleta: {
        Row: {
          atleta_id: string
          creado_en: string
          fecha: string
          id: string
          tipo: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          atleta_id: string
          creado_en?: string
          fecha?: string
          id?: string
          tipo: string
          valor: number
        }
        Update: {
          atleta_id?: string
          creado_en?: string
          fecha?: string
          id?: string
          tipo?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "medida_atleta_atleta_id_fkey"
            columns: ["atleta_id"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
        ]
      }
      objetivo: {
        Row: {
          atleta_id: string
          creado_en: string
          descripcion: string
          fecha_objetivo: string | null
          id: string
          meta: string | null
          principal: boolean
        }
        ComputedFields: never
        Insert: {
          atleta_id: string
          creado_en?: string
          descripcion: string
          fecha_objetivo?: string | null
          id?: string
          meta?: string | null
          principal?: boolean
        }
        Update: {
          atleta_id?: string
          creado_en?: string
          descripcion?: string
          fecha_objetivo?: string | null
          id?: string
          meta?: string | null
          principal?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "objetivo_atleta_id_fkey"
            columns: ["atleta_id"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
        ]
      }
      pago: {
        Row: {
          atleta_id: string
          creado_en: string
          fecha: string
          id: string
          medio: string | null
          monto: number
          nota: string | null
        }
        ComputedFields: never
        Insert: {
          atleta_id: string
          creado_en?: string
          fecha?: string
          id?: string
          medio?: string | null
          monto: number
          nota?: string | null
        }
        Update: {
          atleta_id?: string
          creado_en?: string
          fecha?: string
          id?: string
          medio?: string | null
          monto?: number
          nota?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pago_atleta_id_fkey"
            columns: ["atleta_id"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
        ]
      }
      pago_ciclo: {
        Row: {
          ciclo_id: string
          id: string
          monto_asignado: number
          pago_id: string
        }
        ComputedFields: never
        Insert: {
          ciclo_id: string
          id?: string
          monto_asignado: number
          pago_id: string
        }
        Update: {
          ciclo_id?: string
          id?: string
          monto_asignado?: number
          pago_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pago_ciclo_ciclo_id_fkey"
            columns: ["ciclo_id"]
            isOneToOne: false
            referencedRelation: "ciclo_cobro"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pago_ciclo_pago_id_fkey"
            columns: ["pago_id"]
            isOneToOne: false
            referencedRelation: "pago"
            referencedColumns: ["id"]
          },
        ]
      }
      pausa: {
        Row: {
          atleta_id: string
          creado_en: string
          fecha_pausa: string
          fecha_reanudacion: string | null
          id: string
          motivo: string | null
        }
        ComputedFields: never
        Insert: {
          atleta_id: string
          creado_en?: string
          fecha_pausa: string
          fecha_reanudacion?: string | null
          id?: string
          motivo?: string | null
        }
        Update: {
          atleta_id?: string
          creado_en?: string
          fecha_pausa?: string
          fecha_reanudacion?: string | null
          id?: string
          motivo?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pausa_atleta_id_fkey"
            columns: ["atleta_id"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
        ]
      }
      rangos_bikefit: {
        Row: {
          actualizado_en: string
          id: number
          rangos: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          actualizado_en?: string
          id?: number
          rangos: NonNullable<Json>
        }
        Update: {
          actualizado_en?: string
          id?: number
          rangos?: NonNullable<Json>
        }
        Relationships: []
      }
      rangos_natacion: {
        Row: {
          actualizado_en: string
          id: number
          rangos: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          actualizado_en?: string
          id?: number
          rangos: NonNullable<Json>
        }
        Update: {
          actualizado_en?: string
          id?: number
          rangos?: NonNullable<Json>
        }
        Relationships: []
      }
      rangos_trote: {
        Row: {
          actualizado_en: string
          id: number
          rangos: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          actualizado_en?: string
          id?: number
          rangos: NonNullable<Json>
        }
        Update: {
          actualizado_en?: string
          id?: number
          rangos?: NonNullable<Json>
        }
        Relationships: []
      }
      semana_control: {
        Row: {
          analizada: boolean
          atleta_id: string
          creado_en: string
          fecha_analisis: string | null
          fecha_plan: string | null
          id: string
          nota: string | null
          planeada: boolean
          semana_inicio: string
        }
        ComputedFields: never
        Insert: {
          analizada?: boolean
          atleta_id: string
          creado_en?: string
          fecha_analisis?: string | null
          fecha_plan?: string | null
          id?: string
          nota?: string | null
          planeada?: boolean
          semana_inicio: string
        }
        Update: {
          analizada?: boolean
          atleta_id?: string
          creado_en?: string
          fecha_analisis?: string | null
          fecha_plan?: string | null
          id?: string
          nota?: string | null
          planeada?: boolean
          semana_inicio?: string
        }
        Relationships: [
          {
            foreignKeyName: "semana_control_atleta_id_fkey"
            columns: ["atleta_id"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
        ]
      }
      tarifa: {
        Row: {
          atleta_id: string
          creado_en: string
          id: string
          valor_mensual: number
          vigente_desde: string
        }
        ComputedFields: never
        Insert: {
          atleta_id: string
          creado_en?: string
          id?: string
          valor_mensual: number
          vigente_desde: string
        }
        Update: {
          atleta_id?: string
          creado_en?: string
          id?: string
          valor_mensual?: number
          vigente_desde?: string
        }
        Relationships: [
          {
            foreignKeyName: "tarifa_atleta_id_fkey"
            columns: ["atleta_id"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
        ]
      }
      test_atleta: {
        Row: {
          analisis: Json | null
          atleta_id: string
          creado_en: string
          fecha: string
          fotos: string[] | null
          id: string
          medida_id: string | null
          notas: string | null
          potencia_20: number | null
          protocolo_ftp: string | null
          resultado: number | null
          tiempo_200: number | null
          tiempo_400: number | null
          tiempo_5k: number | null
          tipo: string
        }
        ComputedFields: never
        Insert: {
          analisis?: Json | null
          atleta_id: string
          creado_en?: string
          fecha?: string
          fotos?: string[] | null
          id?: string
          medida_id?: string | null
          notas?: string | null
          potencia_20?: number | null
          protocolo_ftp?: string | null
          resultado?: number | null
          tiempo_200?: number | null
          tiempo_400?: number | null
          tiempo_5k?: number | null
          tipo: string
        }
        Update: {
          analisis?: Json | null
          atleta_id?: string
          creado_en?: string
          fecha?: string
          fotos?: string[] | null
          id?: string
          medida_id?: string | null
          notas?: string | null
          potencia_20?: number | null
          protocolo_ftp?: string | null
          resultado?: number | null
          tiempo_200?: number | null
          tiempo_400?: number | null
          tiempo_5k?: number | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "test_atleta_atleta_id_fkey"
            columns: ["atleta_id"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "test_atleta_medida_id_fkey"
            columns: ["medida_id"]
            isOneToOne: false
            referencedRelation: "medida_atleta"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      estado_planilla: {
        Args: Record<PropertyKey, never>
        Returns: {
          creada_en: string
          ultimo_uso: string
        }[]
      }
      guardar_clave_planilla: { Args: { p_hash: string }; Returns: undefined }
      invitacion_vigente: {
        Args: { p_token: string }
        Returns: {
          nombre: string
          vence_en: string
        }[]
      }
      planilla_marcar: {
        Args: {
          p_campo: string
          p_clave: string
          p_marcar: boolean
          p_nombre: string
          p_valor: string
        }
        Returns: string
      }
      responder_invitacion: {
        Args: { p_respuestas: Json; p_token: string }
        Returns: boolean
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const

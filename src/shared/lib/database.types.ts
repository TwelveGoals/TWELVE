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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      admins: {
        Row: {
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      feedback: {
        Row: {
          created_at: string
          handled_at: string | null
          id: string
          kind: string
          language: string
          message: string
          route: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          handled_at?: string | null
          id?: string
          kind: string
          language: string
          message: string
          route?: string | null
          user_id?: string
        }
        Update: {
          created_at?: string
          handled_at?: string | null
          id?: string
          kind?: string
          language?: string
          message?: string
          route?: string | null
          user_id?: string
        }
        Relationships: []
      }
      journeys: {
        Row: {
          created_at: string
          id: string
          starts_on: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          starts_on: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          starts_on?: string
          user_id?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          created_at: string
          dedupe_key: string
          id: string
          params: NonNullable<Json>
          read_at: string | null
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dedupe_key: string
          id?: string
          params?: NonNullable<Json>
          read_at?: string | null
          type: string
          user_id: string
        }
        Update: {
          created_at?: string
          dedupe_key?: string
          id?: string
          params?: NonNullable<Json>
          read_at?: string | null
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      practice_logs: {
        Row: {
          conditions_met: string[]
          created_at: string
          done: boolean
          id: string
          minutes: number
          note: string | null
          practiced_on: string
          station_id: string
          updated_at: string
          user_id: string
          value: number | null
        }
        ComputedFields: never
        Insert: {
          conditions_met?: string[]
          created_at?: string
          done?: boolean
          id?: string
          minutes: number
          note?: string | null
          practiced_on: string
          station_id: string
          updated_at?: string
          user_id: string
          value?: number | null
        }
        Update: {
          conditions_met?: string[]
          created_at?: string
          done?: boolean
          id?: string
          minutes?: number
          note?: string | null
          practiced_on?: string
          station_id?: string
          updated_at?: string
          user_id?: string
          value?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "practice_logs_station_id_fkey"
            columns: ["station_id"]
            isOneToOne: false
            referencedRelation: "stations"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          addressed_as: string | null
          closed_at: string | null
          created_at: string
          display_name: string | null
          id: string
          is_private: boolean
          language: string
          pending_time_zone: string | null
          push_types: string[]
          story_seen_at: string | null
          theme: string
          time_zone: string
          tour_done_at: string | null
          updated_at: string
          username: string | null
        }
        ComputedFields: never
        Insert: {
          addressed_as?: string | null
          closed_at?: string | null
          created_at?: string
          display_name?: string | null
          id: string
          is_private?: boolean
          language?: string
          pending_time_zone?: string | null
          push_types?: string[]
          story_seen_at?: string | null
          theme?: string
          time_zone?: string
          tour_done_at?: string | null
          updated_at?: string
          username?: string | null
        }
        Update: {
          addressed_as?: string | null
          closed_at?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          is_private?: boolean
          language?: string
          pending_time_zone?: string | null
          push_types?: string[]
          story_seen_at?: string | null
          theme?: string
          time_zone?: string
          tour_done_at?: string | null
          updated_at?: string
          username?: string | null
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          last_used_at: string | null
          p256dh: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          last_used_at?: string | null
          p256dh: string
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          last_used_at?: string | null
          p256dh?: string
          user_id?: string
        }
        Relationships: []
      }
      skill_categories: {
        Row: {
          code: string
          created_at: string
          id: string
          name_en: string
          name_he: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          id?: string
          name_en: string
          name_he: string
          sort_order: number
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          name_en?: string
          name_he?: string
          sort_order?: number
        }
        Relationships: []
      }
      skills: {
        Row: {
          category_id: string
          code: string | null
          created_at: string
          default_metric_type: string | null
          default_target: number | null
          default_unit_id: string | null
          description_en: string | null
          description_he: string | null
          id: string
          is_light: boolean
          merged_into: string | null
          name_en: string | null
          name_he: string | null
          status: string
          suggested_by: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category_id: string
          code?: string | null
          created_at?: string
          default_metric_type?: string | null
          default_target?: number | null
          default_unit_id?: string | null
          description_en?: string | null
          description_he?: string | null
          id?: string
          is_light?: boolean
          merged_into?: string | null
          name_en?: string | null
          name_he?: string | null
          status?: string
          suggested_by?: string | null
          updated_at?: string
        }
        Update: {
          category_id?: string
          code?: string | null
          created_at?: string
          default_metric_type?: string | null
          default_target?: number | null
          default_unit_id?: string | null
          description_en?: string | null
          description_he?: string | null
          id?: string
          is_light?: boolean
          merged_into?: string | null
          name_en?: string | null
          name_he?: string | null
          status?: string
          suggested_by?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "skills_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "skill_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "skills_default_unit_id_default_metric_type_fkey"
            columns: ["default_unit_id", "default_metric_type"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id", "metric_type"]
          },
        ]
      }
      stations: {
        Row: {
          audience_size: number | null
          challenge: string | null
          conditions: string[]
          confirmed_at: string | null
          created_at: string
          goal_key: string | null
          id: string
          journey_id: string
          metric_type: string | null
          minutes_per_session: number | null
          month_index: number
          result: string | null
          sessions_per_week: number | null
          skill_id: string | null
          starts_on: string
          target: number | null
          unit_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          audience_size?: number | null
          challenge?: string | null
          conditions?: string[]
          confirmed_at?: string | null
          created_at?: string
          goal_key?: string | null
          id?: string
          journey_id: string
          metric_type?: string | null
          minutes_per_session?: number | null
          month_index: number
          result?: string | null
          sessions_per_week?: number | null
          skill_id?: string | null
          starts_on: string
          target?: number | null
          unit_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          audience_size?: number | null
          challenge?: string | null
          conditions?: string[]
          confirmed_at?: string | null
          created_at?: string
          goal_key?: string | null
          id?: string
          journey_id?: string
          metric_type?: string | null
          minutes_per_session?: number | null
          month_index?: number
          result?: string | null
          sessions_per_week?: number | null
          skill_id?: string | null
          starts_on?: string
          target?: number | null
          unit_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stations_journey_id_fkey"
            columns: ["journey_id"]
            isOneToOne: false
            referencedRelation: "journeys"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stations_skill_id_fkey"
            columns: ["skill_id"]
            isOneToOne: false
            referencedRelation: "skills"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stations_unit_id_metric_type_fkey"
            columns: ["unit_id", "metric_type"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id", "metric_type"]
          },
        ]
      }
      terms_acceptances: {
        Row: {
          accepted_at: string
          id: string
          terms_version: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string
          id?: string
          terms_version: string
          user_id?: string
        }
        Update: {
          accepted_at?: string
          id?: string
          terms_version?: string
          user_id?: string
        }
        Relationships: []
      }
      units: {
        Row: {
          code: string
          created_at: string
          id: string
          lower_is_harder: boolean
          metric_type: string
          name_en: string
          name_he: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          id?: string
          lower_is_harder?: boolean
          metric_type: string
          name_en: string
          name_he: string
          sort_order?: number
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          lower_is_harder?: boolean
          metric_type?: string
          name_en?: string
          name_he?: string
          sort_order?: number
        }
        Relationships: []
      }
      weekly_checkins: {
        Row: {
          created_at: string
          feeling: number
          helped: string | null
          hindered: string | null
          id: string
          journey_id: string
          updated_at: string
          user_id: string
          week_starts_on: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          feeling: number
          helped?: string | null
          hindered?: string | null
          id?: string
          journey_id: string
          updated_at?: string
          user_id?: string
          week_starts_on: string
        }
        Update: {
          created_at?: string
          feeling?: number
          helped?: string | null
          hindered?: string | null
          id?: string
          journey_id?: string
          updated_at?: string
          user_id?: string
          week_starts_on?: string
        }
        Relationships: [
          {
            foreignKeyName: "weekly_checkins_journey_id_fkey"
            columns: ["journey_id"]
            isOneToOne: false
            referencedRelation: "journeys"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      app_now: { Args: Record<PropertyKey, never>; Returns: string }
      close_account: { Args: Record<PropertyKey, never>; Returns: string }
      goal_availability: {
        Args: {
          audience_size: number
          conditions: string[]
          metric_type: string
          skill_id: string
          station_id: string
          target: number
          unit_id: string
        }
        Returns: Json
      }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      push_results: { Args: { gone: string[]; sent: string[] }; Returns: undefined }
      restore_account: { Args: Record<PropertyKey, never>; Returns: boolean }
      save_push_subscription: {
        Args: { sub_auth: string; sub_endpoint: string; sub_p256dh: string }
        Returns: undefined
      }
      mark_notifications_read: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      station_pace: {
        Args: { station_id: string }
        Returns: {
          done: number
          gap: number
          planned: number
          tone: string
        }[]
      }
      test_clock_status: { Args: Record<PropertyKey, never>; Returns: Json }
      username_available: { Args: { candidate: string }; Returns: boolean }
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

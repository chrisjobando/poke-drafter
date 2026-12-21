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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      drafts: {
        Row: {
          active_gym: string | null
          active_trainer: string | null
          id: string
          is_active: boolean
          round_number: number
        }
        ComputedFields: never
        Insert: {
          active_gym?: string | null
          active_trainer?: string | null
          id?: string
          is_active?: boolean
          round_number?: number
        }
        Update: {
          active_gym?: string | null
          active_trainer?: string | null
          id?: string
          is_active?: boolean
          round_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "drafts_active_gym_fkey"
            columns: ["active_gym"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "drafts_active_trainer_fkey"
            columns: ["active_trainer"]
            isOneToOne: false
            referencedRelation: "trainers"
            referencedColumns: ["id"]
          },
        ]
      }
      gyms: {
        Row: {
          gym_name: string
          id: string
        }
        ComputedFields: never
        Insert: {
          gym_name: string
          id?: string
        }
        Update: {
          gym_name?: string
          id?: string
        }
        Relationships: []
      }
      pokemon: {
        Row: {
          avatar_url: string | null
          created_at: string
          evolution_chain: string[] | null
          gym_id: string
          id: string
          name: string
          pokemon_id: string
          team_id: string | null
          type: string[]
          weakness: string[]
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          evolution_chain?: string[] | null
          gym_id: string
          id?: string
          name: string
          pokemon_id: string
          team_id?: string | null
          type: string[]
          weakness: string[]
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          evolution_chain?: string[] | null
          gym_id?: string
          id?: string
          name?: string
          pokemon_id?: string
          team_id?: string | null
          type?: string[]
          weakness?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "pokemon_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pokemon_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pokemon_team_id_gym_id_fkey"
            columns: ["team_id", "gym_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id", "gym_id"]
          },
        ]
      }
      series: {
        Row: {
          archived: boolean
          created_at: string
          gym_preview: Json | null
          host_id: string
          id: string
          name: string
          revision: number
          status: string
        }
        ComputedFields: never
        Insert: {
          archived?: boolean
          created_at?: string
          gym_preview?: Json | null
          host_id: string
          id?: string
          name: string
          revision?: number
          status?: string
        }
        Update: {
          archived?: boolean
          created_at?: string
          gym_preview?: Json | null
          host_id?: string
          id?: string
          name?: string
          revision?: number
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "series_host_id_fkey"
            columns: ["host_id"]
            isOneToOne: false
            referencedRelation: "trainers"
            referencedColumns: ["id"]
          },
        ]
      }
      series_gym_results: {
        Row: {
          gym_id: string
          outcome: string
          series_id: string
          trainer_id: string
        }
        ComputedFields: never
        Insert: {
          gym_id: string
          outcome: string
          series_id: string
          trainer_id: string
        }
        Update: {
          gym_id?: string
          outcome?: string
          series_id?: string
          trainer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "series_gym_results_series_id_gym_id_fkey"
            columns: ["series_id", "gym_id"]
            isOneToOne: false
            referencedRelation: "series_gyms"
            referencedColumns: ["series_id", "id"]
          },
          {
            foreignKeyName: "series_gym_results_series_id_trainer_id_fkey"
            columns: ["series_id", "trainer_id"]
            isOneToOne: false
            referencedRelation: "series_members"
            referencedColumns: ["series_id", "trainer_id"]
          },
        ]
      }
      series_gyms: {
        Row: {
          completed_at: string | null
          gym_types: string[]
          id: string
          label: string
          leader_name: string | null
          leader_team: number[]
          level_cap: number | null
          paused: boolean
          position: number
          series_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          gym_types?: string[]
          id?: string
          label: string
          leader_name?: string | null
          leader_team?: number[]
          level_cap?: number | null
          paused?: boolean
          position: number
          series_id: string
        }
        Update: {
          completed_at?: string | null
          gym_types?: string[]
          id?: string
          label?: string
          leader_name?: string | null
          leader_team?: number[]
          level_cap?: number | null
          paused?: boolean
          position?: number
          series_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "series_gyms_series_id_fkey"
            columns: ["series_id"]
            isOneToOne: false
            referencedRelation: "series"
            referencedColumns: ["id"]
          },
        ]
      }
      series_members: {
        Row: {
          display_name: string
          joined_at: string
          series_id: string
          trainer_id: string
        }
        ComputedFields: never
        Insert: {
          display_name: string
          joined_at?: string
          series_id: string
          trainer_id: string
        }
        Update: {
          display_name?: string
          joined_at?: string
          series_id?: string
          trainer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "series_members_series_id_fkey"
            columns: ["series_id"]
            isOneToOne: false
            referencedRelation: "series"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "series_members_trainer_id_fkey"
            columns: ["trainer_id"]
            isOneToOne: false
            referencedRelation: "trainers"
            referencedColumns: ["id"]
          },
        ]
      }
      series_turns: {
        Row: {
          gym_id: string
          picked_at: string | null
          round_number: number
          series_id: string
          species_id: number | null
          trainer_id: string
          turn_number: number
        }
        ComputedFields: never
        Insert: {
          gym_id: string
          picked_at?: string | null
          round_number: number
          series_id: string
          species_id?: number | null
          trainer_id: string
          turn_number: number
        }
        Update: {
          gym_id?: string
          picked_at?: string | null
          round_number?: number
          series_id?: string
          species_id?: number | null
          trainer_id?: string
          turn_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "series_turns_series_id_gym_id_fkey"
            columns: ["series_id", "gym_id"]
            isOneToOne: false
            referencedRelation: "series_gyms"
            referencedColumns: ["series_id", "id"]
          },
          {
            foreignKeyName: "series_turns_series_id_trainer_id_fkey"
            columns: ["series_id", "trainer_id"]
            isOneToOne: false
            referencedRelation: "series_members"
            referencedColumns: ["series_id", "trainer_id"]
          },
        ]
      }
      teams: {
        Row: {
          gym_id: string
          id: string
          trainer_id: string
        }
        ComputedFields: never
        Insert: {
          gym_id: string
          id?: string
          trainer_id: string
        }
        Update: {
          gym_id?: string
          id?: string
          trainer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "teams_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teams_trainer_id_fkey"
            columns: ["trainer_id"]
            isOneToOne: false
            referencedRelation: "trainers"
            referencedColumns: ["id"]
          },
        ]
      }
      trainer_portraits: {
        Row: {
          appearance: NonNullable<Json>
          trainer_id: string
        }
        ComputedFields: never
        Insert: {
          appearance: NonNullable<Json>
          trainer_id: string
        }
        Update: {
          appearance?: NonNullable<Json>
          trainer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trainer_portraits_trainer_id_fkey"
            columns: ["trainer_id"]
            isOneToOne: true
            referencedRelation: "trainers"
            referencedColumns: ["id"]
          },
        ]
      }
      trainers: {
        Row: {
          auth_id: string
          display_name: string
          id: string
          role: Database["public"]["Enums"]["role"]
        }
        ComputedFields: never
        Insert: {
          auth_id: string
          display_name: string
          id?: string
          role?: Database["public"]["Enums"]["role"]
        }
        Update: {
          auth_id?: string
          display_name?: string
          id?: string
          role?: Database["public"]["Enums"]["role"]
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      control_series_draft: {
        Args: {
          command: string
          expected_revision: number
          target_gym: string
          target_id: string
        }
        Returns: number
      }
      create_series: { Args: { series_name: string }; Returns: string }
      create_trainer_profile: {
        Args: { portrait: Json; trainer_name: string }
        Returns: undefined
      }
      finish_series: {
        Args: { expected_revision: number; target_id: string }
        Returns: number
      }
      join_series: { Args: { invite_code: string }; Returns: string }
      manage_series: {
        Args: {
          command: string
          expected_revision: number
          member_id?: string
          new_name?: string
          target_id: string
        }
        Returns: number
      }
      pick_series_species: {
        Args: {
          expected_revision: number
          expected_turn: number
          species: number
          target_gym: string
          target_id: string
        }
        Returns: number
      }
      preview_series_invite: { Args: { invite_code: string }; Returns: string }
      record_gym_result: {
        Args: {
          expected_outcome: string
          result: string
          target_gym: string
          target_id: string
          target_trainer: string
        }
        Returns: undefined
      }
      save_trainer_profile: {
        Args: { portrait: Json; trainer_name: string }
        Returns: undefined
      }
      series_gym_board: {
        Args: { target_gym: string; target_id: string }
        Returns: Json
      }
      series_invite_code: {
        Args: { replace_link?: boolean; target_id: string }
        Returns: string
      }
      series_lobby_snapshot: { Args: { target_id: string }; Returns: Json }
      series_overview: {
        Args: Record<PropertyKey, never>
        Returns: {
          archived: boolean
          host_id: string
          id: string
          member_count: number
          my_turn: boolean
          name: string
          paused: boolean
          revision: number
          status: string
          turn_number: number
        }[]
      }
      share_gym_preview: {
        Args: {
          cap?: number
          expected_revision: number
          gym_label: string
          leader: string
          opponents: number[]
          specialties: string[]
          target_id: string
        }
        Returns: number
      }
      start_scouted_gym: {
        Args: {
          cap?: number
          expected_revision: number
          gym_label: string
          leader?: string
          opponents?: number[]
          specialties?: string[]
          target_id: string
        }
        Returns: string
      }
      start_series_gym: {
        Args: {
          expected_revision: number
          gym_label: string
          target_id: string
        }
        Returns: string
      }
    }
    Enums: {
      role: "trainer" | "admin"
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
    Enums: {
      role: ["trainer", "admin"],
    },
  },
} as const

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
      blocked_users: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
        }
        ComputedFields: never
        Insert: {
          blocked_id: string
          blocker_id: string
          created_at?: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "blocked_users_blocked_id_fkey"
            columns: ["blocked_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blocked_users_blocker_id_fkey"
            columns: ["blocker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      calls: {
        Row: {
          accepted_at: string | null
          callee_id: string
          callee_ping: string
          caller_id: string
          caller_ping: string
          conversation_id: string
          created_at: string
          ended_at: string | null
          expires_at: string
          id: string
          kind: string
          status: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          callee_id: string
          callee_ping?: string
          caller_id: string
          caller_ping?: string
          conversation_id: string
          created_at?: string
          ended_at?: string | null
          expires_at?: string
          id?: string
          kind: string
          status?: string
        }
        Update: {
          accepted_at?: string | null
          callee_id?: string
          callee_ping?: string
          caller_id?: string
          caller_ping?: string
          conversation_id?: string
          created_at?: string
          ended_at?: string | null
          expires_at?: string
          id?: string
          kind?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "calls_callee_id_fkey"
            columns: ["callee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calls_caller_id_fkey"
            columns: ["caller_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calls_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      conversation_members: {
        Row: {
          archived: boolean
          conversation_id: string
          disappearing_after: number
          joined_at: string
          last_delivered_at: string
          last_read_at: string
          muted: boolean
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          archived?: boolean
          conversation_id: string
          disappearing_after?: number
          joined_at?: string
          last_delivered_at?: string
          last_read_at?: string
          muted?: boolean
          role?: string
          user_id: string
        }
        Update: {
          archived?: boolean
          conversation_id?: string
          disappearing_after?: number
          joined_at?: string
          last_delivered_at?: string
          last_read_at?: string
          muted?: boolean
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversation_members_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          avatar_url: string | null
          created_at: string
          created_by: string | null
          description: string | null
          dm_key: string | null
          id: string
          is_group: boolean
          last_message_at: string
          only_admins_edit: boolean
          only_admins_send: boolean
          title: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          dm_key?: string | null
          id?: string
          is_group?: boolean
          last_message_at?: string
          only_admins_edit?: boolean
          only_admins_send?: boolean
          title?: string | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          dm_key?: string | null
          id?: string
          is_group?: boolean
          last_message_at?: string
          only_admins_edit?: boolean
          only_admins_send?: boolean
          title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "conversations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      message_attachments: {
        Row: {
          created_at: string
          duration_seconds: number | null
          file_name: string
          id: string
          message_id: string
          mime_type: string
          size_bytes: number
          storage_path: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duration_seconds?: number | null
          file_name?: string
          id?: string
          message_id: string
          mime_type?: string
          size_bytes?: number
          storage_path: string
        }
        Update: {
          created_at?: string
          duration_seconds?: number | null
          file_name?: string
          id?: string
          message_id?: string
          mime_type?: string
          size_bytes?: number
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_attachments_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      message_pins: {
        Row: {
          conversation_id: string
          created_at: string
          message_id: string
          pinned_by: string
        }
        ComputedFields: never
        Insert: {
          conversation_id: string
          created_at?: string
          message_id: string
          pinned_by: string
        }
        Update: {
          conversation_id?: string
          created_at?: string
          message_id?: string
          pinned_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_pins_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_pins_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: true
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_pins_pinned_by_fkey"
            columns: ["pinned_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      message_reactions: {
        Row: {
          created_at: string
          emoji: string
          message_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          emoji: string
          message_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          emoji?: string
          message_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_reactions_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_reactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          body: string
          conversation_id: string
          created_at: string
          deleted_at: string | null
          edited_at: string | null
          expires_at: string | null
          forwarded: boolean
          id: string
          kind: string
          reply_to_id: string | null
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          conversation_id: string
          created_at?: string
          deleted_at?: string | null
          edited_at?: string | null
          expires_at?: string | null
          forwarded?: boolean
          id?: string
          kind?: string
          reply_to_id?: string | null
          sender_id: string
        }
        Update: {
          body?: string
          conversation_id?: string
          created_at?: string
          deleted_at?: string | null
          edited_at?: string | null
          forwarded?: boolean
          id?: string
          kind?: string
          reply_to_id?: string | null
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_reply_to_id_fkey"
            columns: ["reply_to_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      moment_reactions: {
        Row: {
          created_at: string
          emoji: string
          moment_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          emoji: string
          moment_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          emoji?: string
          moment_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "moment_reactions_moment_id_fkey"
            columns: ["moment_id"]
            isOneToOne: false
            referencedRelation: "moments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "moment_reactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      moment_views: {
        Row: {
          moment_id: string
          viewed_at: string
          viewer_id: string
        }
        ComputedFields: never
        Insert: {
          moment_id: string
          viewed_at?: string
          viewer_id: string
        }
        Update: {
          moment_id?: string
          viewed_at?: string
          viewer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "moment_views_moment_id_fkey"
            columns: ["moment_id"]
            isOneToOne: false
            referencedRelation: "moments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "moment_views_viewer_id_fkey"
            columns: ["viewer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      moments: {
        Row: {
          author_id: string
          background: string
          caption: string
          created_at: string
          expires_at: string
          id: string
          kind: string
          media_path: string | null
          text_content: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          background?: string
          caption?: string
          created_at?: string
          expires_at?: string
          id?: string
          kind: string
          media_path?: string | null
          text_content?: string
        }
        Update: {
          author_id?: string
          background?: string
          caption?: string
          created_at?: string
          expires_at?: string
          id?: string
          kind?: string
          media_path?: string | null
          text_content?: string
        }
        Relationships: [
          {
            foreignKeyName: "moments_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_preferences: {
        Row: {
          calls: boolean
          groups: boolean
          messages: boolean
          moments: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          calls?: boolean
          groups?: boolean
          messages?: boolean
          moments?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          calls?: boolean
          groups?: boolean
          messages?: boolean
          moments?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_private: {
        Row: {
          age: number | null
          email: string
          phone: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          age?: number | null
          email?: string
          phone?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          age?: number | null
          email?: string
          phone?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_private_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          bio: string
          city: string
          created_at: string
          full_name: string
          id: string
          last_seen_at: string
          onboarded: boolean
          updated_at: string
          username: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          bio?: string
          city?: string
          created_at?: string
          full_name?: string
          id: string
          last_seen_at?: string
          onboarded?: boolean
          updated_at?: string
          username?: string | null
        }
        Update: {
          avatar_url?: string | null
          bio?: string
          city?: string
          created_at?: string
          full_name?: string
          id?: string
          last_seen_at?: string
          onboarded?: boolean
          updated_at?: string
          username?: string | null
        }
        Relationships: []
      }
      user_settings: {
        Row: {
          contact_sync_enabled: boolean
          dark_mode: boolean
          language: string
          read_receipts: boolean
          show_online: boolean
          theme: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          contact_sync_enabled?: boolean
          dark_mode?: boolean
          language?: string
          read_receipts?: boolean
          show_online?: boolean
          theme?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          contact_sync_enabled?: boolean
          dark_mode?: boolean
          language?: string
          read_receipts?: boolean
          show_online?: boolean
          theme?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_settings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      add_group_members: {
        Args: { conv: string; p_members: string[] }
        Returns: number
      }
      can_send: { Args: { conv: string; uid: string }; Returns: boolean }
      complete_profile: {
        Args: {
          p_age: number
          p_avatar_path: string
          p_city: string
          p_full_name: string
          p_phone: string
        }
        Returns: undefined
      }
      conversation_peers: {
        Args: { conv: string }
        Returns: {
          last_delivered_at: string
          last_read_at: string
          user_id: string
        }[]
      }
      create_group: {
        Args: { p_description: string; p_members: string[]; p_title: string }
        Returns: string
      }
      delete_group: { Args: { conv: string }; Returns: undefined }
      display_name: { Args: { uid: string }; Returns: string }
      dm_partner: { Args: { conv: string; uid: string }; Returns: string }
      email_confirmed: { Args: Record<PropertyKey, never>; Returns: boolean }
      expire_my_calls: { Args: Record<PropertyKey, never>; Returns: undefined }
      finish_call: {
        Args: { p_call: string }
        Returns: {
          accepted_at: string | null
          callee_id: string
          callee_ping: string
          caller_id: string
          caller_ping: string
          conversation_id: string
          created_at: string
          ended_at: string | null
          expires_at: string
          id: string
          kind: string
          status: string
        }
        SetofOptions: {
          from: "*"
          to: "calls"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      get_or_create_dm: { Args: { other: string }; Returns: string }
      group_members: {
        Args: { conv: string }
        Returns: {
          avatar_url: string
          full_name: string
          joined_at: string
          role: string
          user_id: string
        }[]
      }
      group_system_message: {
        Args: { actor: string; conv: string; txt: string }
        Returns: undefined
      }
      is_blocked_between: { Args: { a: string; b: string }; Returns: boolean }
      is_group_admin: { Args: { conv: string; uid: string }; Returns: boolean }
      is_member: { Args: { conv: string; uid: string }; Returns: boolean }
      leave_group: { Args: { conv: string }; Returns: undefined }
      mark_delivered: { Args: Record<PropertyKey, never>; Returns: undefined }
      my_blocked_users: {
        Args: Record<PropertyKey, never>
        Returns: {
          avatar_url: string
          blocked_at: string
          full_name: string
          id: string
        }[]
      }
      my_conversations: {
        Args: Record<PropertyKey, never>
        Returns: {
          archived: boolean
          conversation_id: string
          group_avatar: string
          is_group: boolean
          last_body: string
          last_deleted: boolean
          last_kind: string
          last_message_at: string
          last_sender_id: string
          muted: boolean
          other_user_id: string
          title: string
          unread_count: number
        }[]
      }
      ping_call: { Args: { p_call: string }; Returns: undefined }
      record_moment_view: { Args: { p_moment: string }; Returns: undefined }
      remove_group_member: {
        Args: { conv: string; uid: string }
        Returns: undefined
      }
      respond_call: {
        Args: { p_accept: boolean; p_call: string }
        Returns: {
          accepted_at: string | null
          callee_id: string
          callee_ping: string
          caller_id: string
          caller_ping: string
          conversation_id: string
          created_at: string
          ended_at: string | null
          expires_at: string
          id: string
          kind: string
          status: string
        }
        SetofOptions: {
          from: "*"
          to: "calls"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      set_group_admin: {
        Args: { conv: string; make_admin: boolean; uid: string }
        Returns: undefined
      }
      set_group_permissions: {
        Args: {
          conv: string
          p_only_admins_edit: boolean
          p_only_admins_send: boolean
        }
        Returns: undefined
      }
      start_call: {
        Args: { p_conversation: string; p_kind: string }
        Returns: {
          accepted_at: string | null
          callee_id: string
          callee_ping: string
          caller_id: string
          caller_ping: string
          conversation_id: string
          created_at: string
          ended_at: string | null
          expires_at: string
          id: string
          kind: string
          status: string
        }
        SetofOptions: {
          from: "*"
          to: "calls"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      touch_last_seen: { Args: Record<PropertyKey, never>; Returns: undefined }
      update_group_info: {
        Args: {
          conv: string
          p_avatar: string
          p_description: string
          p_title: string
        }
        Returns: undefined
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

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
      admin_profiles: {
        Row: {
          created_at: string
          display_name: string | null
          email: string
          is_active: boolean
          role: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name?: string | null
          email: string
          is_active?: boolean
          role?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          display_name?: string | null
          email?: string
          is_active?: boolean
          role?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      ebay_connection_status: {
        Row: {
          ebay_seller_username: string | null
          environment: string
          is_connected: boolean
          last_connected_at: string | null
          last_error: string | null
          last_successful_sync_at: string | null
          last_sync_status: string | null
          refresh_token_expires_at: string | null
          state_deadline: string | null
          state_digest: string | null
          token_expires_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ebay_seller_username?: string | null
          environment: string
          is_connected?: boolean
          last_connected_at?: string | null
          last_error?: string | null
          last_successful_sync_at?: string | null
          last_sync_status?: string | null
          refresh_token_expires_at?: string | null
          state_deadline?: string | null
          state_digest?: string | null
          token_expires_at?: string | null
          updated_at?: string
        }
        Update: {
          ebay_seller_username?: string | null
          environment?: string
          is_connected?: boolean
          last_connected_at?: string | null
          last_error?: string | null
          last_successful_sync_at?: string | null
          last_sync_status?: string | null
          refresh_token_expires_at?: string | null
          state_deadline?: string | null
          state_digest?: string | null
          token_expires_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      ebay_oauth_credentials: {
        Row: {
          access_token_encrypted: string
          access_token_expires_at: string
          ebay_user_id: string | null
          encryption_key_version: number
          environment: string
          refresh_token_encrypted: string
          refresh_token_expires_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          access_token_encrypted: string
          access_token_expires_at: string
          ebay_user_id?: string | null
          encryption_key_version?: number
          environment: string
          refresh_token_encrypted: string
          refresh_token_expires_at?: string | null
          updated_at?: string
        }
        Update: {
          access_token_encrypted?: string
          access_token_expires_at?: string
          ebay_user_id?: string | null
          encryption_key_version?: number
          environment?: string
          refresh_token_encrypted?: string
          refresh_token_expires_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      ebay_sync_logs: {
        Row: {
          completed_at: string | null
          environment: string
          error_summary: string | null
          id: string
          metadata: NonNullable<Json>
          records_created: number
          records_deactivated: number
          records_received: number
          records_updated: number
          started_at: string
          status: string
          sync_type: string
          triggered_by: string | null
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          environment: string
          error_summary?: string | null
          id?: string
          metadata?: NonNullable<Json>
          records_created?: number
          records_deactivated?: number
          records_received?: number
          records_updated?: number
          started_at?: string
          status?: string
          sync_type: string
          triggered_by?: string | null
        }
        Update: {
          completed_at?: string | null
          environment?: string
          error_summary?: string | null
          id?: string
          metadata?: NonNullable<Json>
          records_created?: number
          records_deactivated?: number
          records_received?: number
          records_updated?: number
          started_at?: string
          status?: string
          sync_type?: string
          triggered_by?: string | null
        }
        Relationships: []
      }
      enquiries: {
        Row: {
          attachments_ready: boolean
          created_at: string
          customer_name: string
          ebay_item_id: string | null
          email: string
          email_error: string | null
          email_notification_status: string
          enquiry_status: string
          fault_description: string
          id: string
          internal_notes: string | null
          notification_attempts: number
          oem_part_number: string | null
          phone: string
          preferred_contact_method: string
          preferred_date: string | null
          preferred_time: string | null
          reference_number: string
          retry_after: string | null
          service_environment: string
          service_id: string | null
          service_title_snapshot: string | null
          source_page: string | null
          submission_key: string | null
          updated_at: string
          vehicle_make: string
          vehicle_model: string
          vehicle_registration: string | null
          vehicle_year: string | null
        }
        ComputedFields: never
        Insert: {
          attachments_ready?: boolean
          created_at?: string
          customer_name: string
          ebay_item_id?: string | null
          email: string
          email_error?: string | null
          email_notification_status?: string
          enquiry_status?: string
          fault_description: string
          id?: string
          internal_notes?: string | null
          notification_attempts?: number
          oem_part_number?: string | null
          phone: string
          preferred_contact_method?: string
          preferred_date?: string | null
          preferred_time?: string | null
          reference_number: string
          retry_after?: string | null
          service_environment?: string
          service_id?: string | null
          service_title_snapshot?: string | null
          source_page?: string | null
          submission_key?: string | null
          updated_at?: string
          vehicle_make: string
          vehicle_model: string
          vehicle_registration?: string | null
          vehicle_year?: string | null
        }
        Update: {
          attachments_ready?: boolean
          created_at?: string
          customer_name?: string
          ebay_item_id?: string | null
          email?: string
          email_error?: string | null
          email_notification_status?: string
          enquiry_status?: string
          fault_description?: string
          id?: string
          internal_notes?: string | null
          notification_attempts?: number
          oem_part_number?: string | null
          phone?: string
          preferred_contact_method?: string
          preferred_date?: string | null
          preferred_time?: string | null
          reference_number?: string
          retry_after?: string | null
          service_environment?: string
          service_id?: string | null
          service_title_snapshot?: string | null
          source_page?: string | null
          submission_key?: string | null
          updated_at?: string
          vehicle_make?: string
          vehicle_model?: string
          vehicle_registration?: string | null
          vehicle_year?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "enquiries_service_environment_service_id_fkey"
            columns: ["service_environment", "service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["environment", "id"]
          },
        ]
      }
      enquiry_attachments: {
        Row: {
          created_at: string
          enquiry_id: string
          file_size_bytes: number
          id: string
          mime_type: string
          original_filename: string
          storage_bucket: string
          storage_path: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          enquiry_id: string
          file_size_bytes: number
          id?: string
          mime_type: string
          original_filename: string
          storage_bucket?: string
          storage_path: string
        }
        Update: {
          created_at?: string
          enquiry_id?: string
          file_size_bytes?: number
          id?: string
          mime_type?: string
          original_filename?: string
          storage_bucket?: string
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "enquiry_attachments_enquiry_id_fkey"
            columns: ["enquiry_id"]
            isOneToOne: false
            referencedRelation: "enquiries"
            referencedColumns: ["id"]
          },
        ]
      }
      enquiry_limits: {
        Row: {
          expires_at: string
          fingerprint: string
          hits: number
        }
        ComputedFields: never
        Insert: {
          expires_at: string
          fingerprint: string
          hits: number
        }
        Update: {
          expires_at?: string
          fingerprint?: string
          hits?: number
        }
        Relationships: []
      }
      service_categories: {
        Row: {
          created_at: string
          ebay_category_id: string
          environment: string
          id: string
          name: string
          parent_ebay_category_id: string | null
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ebay_category_id: string
          environment: string
          id?: string
          name: string
          parent_ebay_category_id?: string | null
          slug: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          ebay_category_id?: string
          environment?: string
          id?: string
          name?: string
          parent_ebay_category_id?: string | null
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      service_part_numbers: {
        Row: {
          created_at: string
          id: string
          normalized_part_number: string
          part_number: string
          service_id: string
          source: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          normalized_part_number: string
          part_number: string
          service_id: string
          source?: string
        }
        Update: {
          created_at?: string
          id?: string
          normalized_part_number?: string
          part_number?: string
          service_id?: string
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_part_numbers_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "public_services"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_part_numbers_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      service_vehicle_compatibility: {
        Row: {
          created_at: string
          id: string
          make: string
          model: string | null
          notes: string | null
          service_id: string
          source: string
          year_from: number | null
          year_to: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          make: string
          model?: string | null
          notes?: string | null
          service_id: string
          source?: string
          year_from?: number | null
          year_to?: number | null
        }
        Update: {
          created_at?: string
          id?: string
          make?: string
          model?: string | null
          notes?: string | null
          service_id?: string
          source?: string
          year_from?: number | null
          year_to?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "service_vehicle_compatibility_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "public_services"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_vehicle_compatibility_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      services: {
        Row: {
          category_id: string | null
          created_at: string
          currency: string
          description_html: string | null
          description_text: string | null
          detail_synced_at: string | null
          ebay_category_id: string | null
          ebay_category_name: string | null
          ebay_item_id: string
          environment: string
          featured_rank: number | null
          id: string
          images: NonNullable<Json>
          is_active: boolean
          is_published: boolean
          item_specifics: NonNullable<Json>
          last_synced_at: string
          listing_status: string
          listing_url: string
          price_amount: number | null
          primary_image_url: string | null
          publish_block_reasons: NonNullable<Json>
          search_vector: unknown
          short_description: string | null
          slug: string
          source_created_at: string | null
          source_hash: string | null
          source_payload: NonNullable<Json>
          source_updated_at: string | null
          sync_warnings: NonNullable<Json>
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category_id?: string | null
          created_at?: string
          currency?: string
          description_html?: string | null
          description_text?: string | null
          detail_synced_at?: string | null
          ebay_category_id?: string | null
          ebay_category_name?: string | null
          ebay_item_id: string
          environment: string
          featured_rank?: number | null
          id?: string
          images?: NonNullable<Json>
          is_active?: boolean
          is_published?: boolean
          item_specifics?: NonNullable<Json>
          last_synced_at?: string
          listing_status?: string
          listing_url: string
          price_amount?: number | null
          primary_image_url?: string | null
          publish_block_reasons?: NonNullable<Json>
          search_vector?: never
          short_description?: string | null
          slug: string
          source_created_at?: string | null
          source_hash?: string | null
          source_payload?: NonNullable<Json>
          source_updated_at?: string | null
          sync_warnings?: NonNullable<Json>
          title: string
          updated_at?: string
        }
        Update: {
          category_id?: string | null
          created_at?: string
          currency?: string
          description_html?: string | null
          description_text?: string | null
          detail_synced_at?: string | null
          ebay_category_id?: string | null
          ebay_category_name?: string | null
          ebay_item_id?: string
          environment?: string
          featured_rank?: number | null
          id?: string
          images?: NonNullable<Json>
          is_active?: boolean
          is_published?: boolean
          item_specifics?: NonNullable<Json>
          last_synced_at?: string
          listing_status?: string
          listing_url?: string
          price_amount?: number | null
          primary_image_url?: string | null
          publish_block_reasons?: NonNullable<Json>
          search_vector?: never
          short_description?: string | null
          slug?: string
          source_created_at?: string | null
          source_hash?: string | null
          source_payload?: NonNullable<Json>
          source_updated_at?: string | null
          sync_warnings?: NonNullable<Json>
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "services_environment_category_id_fkey"
            columns: ["environment", "category_id"]
            isOneToOne: false
            referencedRelation: "service_categories"
            referencedColumns: ["environment", "id"]
          },
        ]
      }
    }
    Views: {
      public_services: {
        Row: {
          category_id: string | null
          currency: string | null
          description_text: string | null
          ebay_category_id: string | null
          ebay_category_name: string | null
          ebay_item_id: string | null
          featured_rank: number | null
          id: string | null
          images: Json | null
          last_synced_at: string | null
          listing_url: string | null
          price_amount: number | null
          primary_image_url: string | null
          short_description: string | null
          slug: string | null
          title: string | null
        }
        ComputedFields: never
        Insert: {
          category_id?: string | null
          currency?: string | null
          description_text?: string | null
          ebay_category_id?: string | null
          ebay_category_name?: string | null
          ebay_item_id?: string | null
          featured_rank?: number | null
          id?: string | null
          images?: Json | null
          last_synced_at?: string | null
          listing_url?: string | null
          price_amount?: number | null
          primary_image_url?: string | null
          short_description?: string | null
          slug?: string | null
          title?: string | null
        }
        Update: {
          category_id?: string | null
          currency?: string | null
          description_text?: string | null
          ebay_category_id?: string | null
          ebay_category_name?: string | null
          ebay_item_id?: string | null
          featured_rank?: number | null
          id?: string | null
          images?: Json | null
          last_synced_at?: string | null
          listing_url?: string | null
          price_amount?: number | null
          primary_image_url?: string | null
          short_description?: string | null
          slug?: string | null
          title?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      consume_enquiry_limit: {
        Args: { key_hash: string; quota: number; seconds: number }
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


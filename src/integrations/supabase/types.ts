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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      cart_sessions: {
        Row: {
          contacted_at: string | null
          created_at: string
          customer_email: string | null
          customer_name: string | null
          customer_phone: string | null
          id: string
          items: NonNullable<Json>
          last_activity_at: string
          order_number: string | null
          ordered_at: string | null
          session_key: string
          total: number
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          contacted_at?: string | null
          created_at?: string
          customer_email?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          id?: string
          items?: NonNullable<Json>
          last_activity_at?: string
          order_number?: string | null
          ordered_at?: string | null
          session_key: string
          total?: number
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          contacted_at?: string | null
          created_at?: string
          customer_email?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          id?: string
          items?: NonNullable<Json>
          last_activity_at?: string
          order_number?: string | null
          ordered_at?: string | null
          session_key?: string
          total?: number
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      delivery_cities: {
        Row: {
          created_at: string
          id: string
          name: string
          sort_order: number
          zone_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          sort_order?: number
          zone_id: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          sort_order?: number
          zone_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "delivery_cities_zone_id_fkey"
            columns: ["zone_id"]
            isOneToOne: false
            referencedRelation: "delivery_zones"
            referencedColumns: ["id"]
          },
        ]
      }
      delivery_zones: {
        Row: {
          carrier_name: string
          created_at: string
          eta: string
          fee: number
          id: string
          is_active: boolean
          name: string
          slug: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          carrier_name?: string
          created_at?: string
          eta?: string
          fee?: number
          id?: string
          is_active?: boolean
          name: string
          slug: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          carrier_name?: string
          created_at?: string
          eta?: string
          fee?: number
          id?: string
          is_active?: boolean
          name?: string
          slug?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      hero_settings: {
        Row: {
          background_image_url: string
          background_overlay_color: string
          badge_text: string
          created_at: string
          description: string
          id: string
          is_active: boolean
          primary_button_link: string
          primary_button_text: string
          primary_color: string
          secondary_button_link: string
          secondary_button_text: string
          slides: NonNullable<Json>
          title_highlight: string
          title_part1: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          background_image_url?: string
          background_overlay_color?: string
          badge_text?: string
          created_at?: string
          description?: string
          id?: string
          is_active?: boolean
          primary_button_link?: string
          primary_button_text?: string
          primary_color?: string
          secondary_button_link?: string
          secondary_button_text?: string
          slides?: NonNullable<Json>
          title_highlight?: string
          title_part1?: string
          updated_at?: string
        }
        Update: {
          background_image_url?: string
          background_overlay_color?: string
          badge_text?: string
          created_at?: string
          description?: string
          id?: string
          is_active?: boolean
          primary_button_link?: string
          primary_button_text?: string
          primary_color?: string
          secondary_button_link?: string
          secondary_button_text?: string
          slides?: NonNullable<Json>
          title_highlight?: string
          title_part1?: string
          updated_at?: string
        }
        Relationships: []
      }
      order_items: {
        Row: {
          created_at: string
          id: string
          image_url: string | null
          options: NonNullable<Json>
          order_id: string
          product_id: string | null
          product_name: string
          product_slug: string
          quantity: number
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          image_url?: string | null
          options?: NonNullable<Json>
          order_id: string
          product_id?: string | null
          product_name: string
          product_slug: string
          quantity: number
          unit_price: number
        }
        Update: {
          created_at?: string
          id?: string
          image_url?: string | null
          options?: NonNullable<Json>
          order_id?: string
          product_id?: string | null
          product_name?: string
          product_slug?: string
          quantity?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products_public"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          admin_notes: string | null
          client_ip: unknown
          created_at: string
          customer_address: string
          customer_name: string
          customer_notes: string | null
          customer_phone: string
          delivery_carrier: string | null
          delivery_zone: string | null
          id: string
          order_number: string
          payment_attempts: number
          payment_method: string
          payment_payer_phone: string | null
          payment_status: string
          payment_submitted_at: string | null
          payment_txn_id: string | null
          payment_verified_at: string | null
          shipping_fee: number
          status: Database["public"]["Enums"]["order_status"]
          subtotal: number
          total: number
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          client_ip?: unknown
          created_at?: string
          customer_address: string
          customer_name: string
          customer_notes?: string | null
          customer_phone: string
          delivery_carrier?: string | null
          delivery_zone?: string | null
          id?: string
          order_number?: string
          payment_attempts?: number
          payment_method?: string
          payment_payer_phone?: string | null
          payment_status?: string
          payment_submitted_at?: string | null
          payment_txn_id?: string | null
          payment_verified_at?: string | null
          shipping_fee?: number
          status?: Database["public"]["Enums"]["order_status"]
          subtotal: number
          total: number
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          admin_notes?: string | null
          client_ip?: unknown
          created_at?: string
          customer_address?: string
          customer_name?: string
          customer_notes?: string | null
          customer_phone?: string
          delivery_carrier?: string | null
          delivery_zone?: string | null
          id?: string
          order_number?: string
          payment_attempts?: number
          payment_method?: string
          payment_payer_phone?: string | null
          payment_status?: string
          payment_submitted_at?: string | null
          payment_txn_id?: string | null
          payment_verified_at?: string | null
          shipping_fee?: number
          status?: Database["public"]["Enums"]["order_status"]
          subtotal?: number
          total?: number
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      product_attribute_values: {
        Row: {
          attribute_id: string
          created_at: string
          id: string
          meta: NonNullable<Json>
          sort_order: number
          value: string
        }
        ComputedFields: never
        Insert: {
          attribute_id: string
          created_at?: string
          id?: string
          meta?: NonNullable<Json>
          sort_order?: number
          value: string
        }
        Update: {
          attribute_id?: string
          created_at?: string
          id?: string
          meta?: NonNullable<Json>
          sort_order?: number
          value?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_attribute_values_attribute_id_fkey"
            columns: ["attribute_id"]
            isOneToOne: false
            referencedRelation: "product_attributes"
            referencedColumns: ["id"]
          },
        ]
      }
      product_attributes: {
        Row: {
          affects_variants: boolean
          category_id: string
          created_at: string
          id: string
          input_type: string
          name: string
          slug: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          affects_variants?: boolean
          category_id: string
          created_at?: string
          id?: string
          input_type?: string
          name: string
          slug: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          affects_variants?: boolean
          category_id?: string
          created_at?: string
          id?: string
          input_type?: string
          name?: string
          slug?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_attributes_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "product_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      product_categories: {
        Row: {
          created_at: string
          id: string
          image_url: string | null
          name: string
          slug: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          image_url?: string | null
          name: string
          slug: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          image_url?: string | null
          name?: string
          slug?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      product_variants: {
        Row: {
          created_at: string
          id: string
          image_url: string | null
          options: NonNullable<Json>
          price: number | null
          product_id: string
          sku: string | null
          stock: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          image_url?: string | null
          options?: NonNullable<Json>
          price?: number | null
          product_id: string
          sku?: string | null
          stock?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          image_url?: string | null
          options?: NonNullable<Json>
          price?: number | null
          product_id?: string
          sku?: string | null
          stock?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_variants_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_variants_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products_public"
            referencedColumns: ["id"]
          },
        ]
      }
      product_videos: {
        Row: {
          created_at: string
          id: string
          mime_type: string | null
          product_id: string
          sort_order: number
          storage_path: string | null
          updated_at: string
          video_url: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          mime_type?: string | null
          product_id: string
          sort_order?: number
          storage_path?: string | null
          updated_at?: string
          video_url: string
        }
        Update: {
          created_at?: string
          id?: string
          mime_type?: string | null
          product_id?: string
          sort_order?: number
          storage_path?: string | null
          updated_at?: string
          video_url?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_videos_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_videos_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products_public"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          badge: string | null
          category: string
          category_id: string | null
          created_at: string
          delivery_zones: NonNullable<Json>
          description: string
          documents: NonNullable<Json>
          enabled_attributes: NonNullable<Json>
          estimated_delivery_time: string | null
          free_shipping: boolean
          highlights: string[]
          id: string
          image_url: string | null
          images: string[]
          is_active: boolean
          is_featured: boolean
          is_new: boolean
          name: string
          old_price: number | null
          price: number
          shipping_cost: number | null
          shipping_type: string
          slug: string
          stock: number
          updated_at: string
          video_generation_id: string | null
          video_status: string | null
          video_url: string | null
          weight: number | null
        }
        ComputedFields: never
        Insert: {
          badge?: string | null
          category: string
          category_id?: string | null
          created_at?: string
          delivery_zones?: NonNullable<Json>
          description?: string
          documents?: NonNullable<Json>
          enabled_attributes?: NonNullable<Json>
          estimated_delivery_time?: string | null
          free_shipping?: boolean
          highlights?: string[]
          id?: string
          image_url?: string | null
          images?: string[]
          is_active?: boolean
          is_featured?: boolean
          is_new?: boolean
          name: string
          old_price?: number | null
          price: number
          shipping_cost?: number | null
          shipping_type?: string
          slug: string
          stock?: number
          updated_at?: string
          video_generation_id?: string | null
          video_status?: string | null
          video_url?: string | null
          weight?: number | null
        }
        Update: {
          badge?: string | null
          category?: string
          category_id?: string | null
          created_at?: string
          delivery_zones?: NonNullable<Json>
          description?: string
          documents?: NonNullable<Json>
          enabled_attributes?: NonNullable<Json>
          estimated_delivery_time?: string | null
          free_shipping?: boolean
          highlights?: string[]
          id?: string
          image_url?: string | null
          images?: string[]
          is_active?: boolean
          is_featured?: boolean
          is_new?: boolean
          name?: string
          old_price?: number | null
          price?: number
          shipping_cost?: number | null
          shipping_type?: string
          slug?: string
          stock?: number
          updated_at?: string
          video_generation_id?: string | null
          video_status?: string | null
          video_url?: string | null
          weight?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "product_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          contacted_at: string | null
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          phone: string | null
          role: string
        }
        ComputedFields: never
        Insert: {
          contacted_at?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id: string
          phone?: string | null
          role?: string
        }
        Update: {
          contacted_at?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          phone?: string | null
          role?: string
        }
        Relationships: []
      }
      site_settings: {
        Row: {
          key: string
          updated_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      products_public: {
        Row: {
          badge: string | null
          category: string | null
          description: string | null
          estimated_delivery_time: string | null
          free_shipping: boolean | null
          highlights: string[] | null
          id: string | null
          image_url: string | null
          images: string[] | null
          is_featured: boolean | null
          is_new: boolean | null
          name: string | null
          old_price: number | null
          price: number | null
          shipping_type: string | null
          slug: string | null
        }
        ComputedFields: never
        Insert: {
          badge?: string | null
          category?: string | null
          description?: string | null
          estimated_delivery_time?: string | null
          free_shipping?: boolean | null
          highlights?: string[] | null
          id?: string | null
          image_url?: string | null
          images?: string[] | null
          is_featured?: boolean | null
          is_new?: boolean | null
          name?: string | null
          old_price?: number | null
          price?: number | null
          shipping_type?: string | null
          slug?: string | null
        }
        Update: {
          badge?: string | null
          category?: string | null
          description?: string | null
          estimated_delivery_time?: string | null
          free_shipping?: boolean | null
          highlights?: string[] | null
          id?: string | null
          image_url?: string | null
          images?: string[] | null
          is_featured?: boolean | null
          is_new?: boolean | null
          name?: string | null
          old_price?: number | null
          price?: number | null
          shipping_type?: string | null
          slug?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      get_payment_value: { Args: { _method: string }; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      mark_cart_ordered: {
        Args: { p_order_number: string; p_session_key: string }
        Returns: undefined
      }
      order_choose_payment: {
        Args: { p_method: string; p_order_number: string; p_phone: string }
        Returns: string
      }
      order_payment_status: {
        Args: { p_order_number: string; p_phone: string }
        Returns: {
          order_number: string
          payment_method: string
          payment_status: string
          payment_submitted_at: string
          payment_txn_id: string
          payment_verified_at: string
          total: number
        }[]
      }
      order_phone_matches: {
        Args: { p_given: string; p_stored: string }
        Returns: boolean
      }
      order_submit_payment: {
        Args: {
          p_order_number: string
          p_payer_phone: string
          p_phone: string
          p_txn_id: string
        }
        Returns: string
      }
      place_order:
        | {
            Args: {
              p_client_ip?: string
              p_customer_address: string
              p_customer_name: string
              p_customer_notes: string
              p_customer_phone: string
              p_honeypot?: string
              p_items: Json
              p_shipping_fee: number
            }
            Returns: {
              order_number: string
              total: number
            }[]
          }
        | {
            Args: {
              p_client_ip?: string
              p_customer_address: string
              p_customer_name: string
              p_customer_notes: string
              p_customer_phone: string
              p_honeypot?: string
              p_items: Json
              p_shipping_fee: number
              p_zone_slug?: string
            }
            Returns: {
              order_number: string
              total: number
            }[]
          }
      suggest_delivery_city: {
        Args: { p_name: string; p_zone_slug: string }
        Returns: {
          created: boolean
          id: string
          name: string
        }[]
      }
      track_cart: {
        Args: {
          p_email?: string
          p_items: Json
          p_name?: string
          p_phone?: string
          p_session_key: string
          p_total: number
        }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "admin" | "user"
      order_status: "nouvelle" | "confirmee" | "expediee" | "livree" | "annulee"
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
      app_role: ["admin", "user"],
      order_status: ["nouvelle", "confirmee", "expediee", "livree", "annulee"],
    },
  },
} as const

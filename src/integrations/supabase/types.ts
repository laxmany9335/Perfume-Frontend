export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1";
  };
  public: {
    Tables: {
      addresses: {
        Row: {
          city: string;
          country: string;
          created_at: string;
          full_name: string;
          id: string;
          is_default: boolean;
          label: string;
          line1: string;
          line2: string;
          postal_code: string;
          region: string;
          user_id: string;
        };
        Insert: {
          city: string;
          country: string;
          created_at?: string;
          full_name: string;
          id?: string;
          is_default?: boolean;
          label: string;
          line1: string;
          line2?: string;
          postal_code: string;
          region: string;
          user_id: string;
        };
        Update: {
          city?: string;
          country?: string;
          created_at?: string;
          full_name?: string;
          id?: string;
          is_default?: boolean;
          label?: string;
          line1?: string;
          line2?: string;
          postal_code?: string;
          region?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      journal_posts: {
        Row: {
          body_paragraphs: Json;
          category: string;
          coordinates: string;
          created_at: string;
          excerpt: string;
          id: string;
          image_key: string;
          published_date: string;
          pull_quote: string;
          reading_time_minutes: number;
          slug: string;
          sort_order: number;
          subtitle: string;
          title: string;
        };
        Insert: {
          body_paragraphs?: Json;
          category: string;
          coordinates: string;
          created_at?: string;
          excerpt: string;
          id?: string;
          image_key: string;
          published_date: string;
          pull_quote: string;
          reading_time_minutes: number;
          slug: string;
          sort_order?: number;
          subtitle: string;
          title: string;
        };
        Update: {
          body_paragraphs?: Json;
          category?: string;
          coordinates?: string;
          created_at?: string;
          excerpt?: string;
          id?: string;
          image_key?: string;
          published_date?: string;
          pull_quote?: string;
          reading_time_minutes?: number;
          slug?: string;
          sort_order?: number;
          subtitle?: string;
          title?: string;
        };
        Relationships: [];
      };
      newsletter_subscribers: {
        Row: {
          created_at: string;
          email: string;
          id: string;
        };
        Insert: {
          created_at?: string;
          email: string;
          id?: string;
        };
        Update: {
          created_at?: string;
          email?: string;
          id?: string;
        };
        Relationships: [];
      };
      orders: {
        Row: {
          created_at: string;
          email: string;
          full_name: string;
          id: string;
          items: Json;
          order_number: string;
          shipping_address: Json;
          shipping_cents: number;
          status: string;
          subtotal_cents: number;
          total_cents: number;
          user_id: string | null;
        };
        Insert: {
          created_at?: string;
          email: string;
          full_name: string;
          id?: string;
          items: Json;
          order_number: string;
          shipping_address: Json;
          shipping_cents?: number;
          status?: string;
          subtotal_cents: number;
          total_cents: number;
          user_id?: string | null;
        };
        Update: {
          created_at?: string;
          email?: string;
          full_name?: string;
          id?: string;
          items?: Json;
          order_number?: string;
          shipping_address?: Json;
          shipping_cents?: number;
          status?: string;
          subtotal_cents?: number;
          total_cents?: number;
          user_id?: string | null;
        };
        Relationships: [];
      };
      territories: {
        Row: {
          base_notes: Json;
          batch_number: string;
          concentration: string;
          coordinates: string;
          created_at: string;
          elevation_range: string;
          harvest_season: string;
          heart_notes: Json;
          id: string;
          image_key: string;
          maceration_weeks: number;
          name: string;
          one_liner: string;
          perfumer_note: string;
          price_100ml_cents: number;
          price_50ml_cents: number;
          price_sample_cents: number;
          slug: string;
          sort_order: number;
          story: string;
          terrain_type: string;
          top_notes: Json;
          topo_seed: number;
        };
        Insert: {
          base_notes?: Json;
          batch_number: string;
          concentration: string;
          coordinates: string;
          created_at?: string;
          elevation_range: string;
          harvest_season: string;
          heart_notes?: Json;
          id?: string;
          image_key: string;
          maceration_weeks: number;
          name: string;
          one_liner: string;
          perfumer_note: string;
          price_100ml_cents: number;
          price_50ml_cents: number;
          price_sample_cents: number;
          slug: string;
          sort_order?: number;
          story: string;
          terrain_type: string;
          top_notes?: Json;
          topo_seed: number;
        };
        Update: {
          base_notes?: Json;
          batch_number?: string;
          concentration?: string;
          coordinates?: string;
          created_at?: string;
          elevation_range?: string;
          harvest_season?: string;
          heart_notes?: Json;
          id?: string;
          image_key?: string;
          maceration_weeks?: number;
          name?: string;
          one_liner?: string;
          perfumer_note?: string;
          price_100ml_cents?: number;
          price_50ml_cents?: number;
          price_sample_cents?: number;
          slug?: string;
          sort_order?: number;
          story?: string;
          terrain_type?: string;
          top_notes?: Json;
          topo_seed?: number;
        };
        Relationships: [];
      };
      worn_quotes: {
        Row: {
          created_at: string;
          id: string;
          quote: string;
          sort_order: number;
          territory_name: string;
          territory_slug: string;
          wearer_name: string;
          wearer_role: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          quote: string;
          sort_order?: number;
          territory_name: string;
          territory_slug: string;
          wearer_name: string;
          wearer_role: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          quote?: string;
          sort_order?: number;
          territory_name?: string;
          territory_slug?: string;
          wearer_name?: string;
          wearer_role?: string;
        };
        Relationships: [
          {
            foreignKeyName: "worn_quotes_territory_slug_fkey";
            columns: ["territory_slug"];
            isOneToOne: false;
            referencedRelation: "territories";
            referencedColumns: ["slug"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      [_ in never]: never;
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;

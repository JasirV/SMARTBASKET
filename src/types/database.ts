/**
 * Database types for the Supabase PostgreSQL schema in `supabase/migrations/`.
 *
 * These types are written by hand to match the migrations. After you link a
 * Supabase project, regenerate them with:
 *   npm run db:types
 * (or `supabase gen types typescript --local > src/types/database.ts`).
 *
 * Conventions:
 * - numeric columns are `number` (PostgREST returns JSON numbers).
 * - timestamptz columns are ISO date strings.
 * - jsonb columns use the `Json` type.
 * - generated columns (`offers.discount_percent`, `audit_logs.id`) are left out
 *   of Insert and Update.
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "12";
  };
  public: {
    Tables: {
      audit_logs: {
        Row: {
          action: string;
          actor_type: string;
          actor_user_id: string | null;
          id: number;
          new_data: Json | null;
          occurred_at: string;
          old_data: Json | null;
          record_pk: string | null;
          table_name: string | null;
        };
        Insert: {
          action: string;
          actor_type?: string;
          actor_user_id?: string | null;
          new_data?: Json | null;
          occurred_at?: string;
          old_data?: Json | null;
          record_pk?: string | null;
          table_name?: string | null;
        };
        Update: {
          action?: string;
          actor_type?: string;
          actor_user_id?: string | null;
          new_data?: Json | null;
          occurred_at?: string;
          old_data?: Json | null;
          record_pk?: string | null;
          table_name?: string | null;
        };
        Relationships: [];
      };
      branches: {
        Row: {
          address_line: string | null;
          area: string | null;
          created_at: string;
          emirate: string;
          id: string;
          is_active: boolean;
          latitude: number;
          longitude: number;
          name_ar: string;
          name_en: string;
          opening_hours: Json | null;
          phone: string | null;
          slug: string;
          supermarket_id: string;
          updated_at: string;
        };
        Insert: {
          address_line?: string | null;
          area?: string | null;
          created_at?: string;
          emirate: string;
          id?: string;
          is_active?: boolean;
          latitude: number;
          longitude: number;
          name_ar: string;
          name_en: string;
          opening_hours?: Json | null;
          phone?: string | null;
          slug: string;
          supermarket_id: string;
          updated_at?: string;
        };
        Update: {
          address_line?: string | null;
          area?: string | null;
          created_at?: string;
          emirate?: string;
          id?: string;
          is_active?: boolean;
          latitude?: number;
          longitude?: number;
          name_ar?: string;
          name_en?: string;
          opening_hours?: Json | null;
          phone?: string | null;
          slug?: string;
          supermarket_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "branches_supermarket_id_fkey";
            columns: ["supermarket_id"];
            isOneToOne: false;
            referencedRelation: "supermarkets";
            referencedColumns: ["id"];
          },
        ];
      };
      cart_items: {
        Row: {
          added_at: string;
          cart_id: string;
          id: string;
          product_id: string;
          quantity: number;
          updated_at: string;
        };
        Insert: {
          added_at?: string;
          cart_id: string;
          id?: string;
          product_id: string;
          quantity?: number;
          updated_at?: string;
        };
        Update: {
          added_at?: string;
          cart_id?: string;
          id?: string;
          product_id?: string;
          quantity?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "cart_items_cart_id_fkey";
            columns: ["cart_id"];
            isOneToOne: false;
            referencedRelation: "guest_carts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cart_items_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ];
      };
      categories: {
        Row: {
          created_at: string;
          display_order: number;
          icon: string | null;
          id: string;
          is_active: boolean;
          name_ar: string;
          name_en: string;
          parent_id: string | null;
          slug: string;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          display_order?: number;
          icon?: string | null;
          id?: string;
          is_active?: boolean;
          name_ar: string;
          name_en: string;
          parent_id?: string | null;
          slug: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          display_order?: number;
          icon?: string | null;
          id?: string;
          is_active?: boolean;
          name_ar?: string;
          name_en?: string;
          parent_id?: string | null;
          slug?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "categories_parent_id_fkey";
            columns: ["parent_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
        ];
      };
      data_import_job_rows: {
        Row: {
          created_at: string;
          id: string;
          issues: Json;
          job_id: string;
          row_data: Json | null;
          row_number: number;
          status: string;
          target_id: string | null;
        };
        Insert: {
          created_at?: string;
          id?: string;
          issues?: Json;
          job_id: string;
          row_data?: Json | null;
          row_number: number;
          status: string;
          target_id?: string | null;
        };
        Update: {
          created_at?: string;
          id?: string;
          issues?: Json;
          job_id?: string;
          row_data?: Json | null;
          row_number?: number;
          status?: string;
          target_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "data_import_job_rows_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: false;
            referencedRelation: "data_import_jobs";
            referencedColumns: ["id"];
          },
        ];
      };
      data_import_jobs: {
        Row: {
          created_at: string;
          dry_run: boolean;
          error_message: string | null;
          file_format: string | null;
          file_name: string | null;
          finished_at: string | null;
          id: string;
          job_type: string;
          metadata: Json;
          records_created: number;
          records_failed: number;
          records_processed: number;
          records_skipped: number;
          records_total: number;
          records_updated: number;
          retry_of: string | null;
          source_id: string;
          source_payload: Json | null;
          started_at: string | null;
          status: string;
          triggered_by: string | null;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          dry_run?: boolean;
          error_message?: string | null;
          file_format?: string | null;
          file_name?: string | null;
          finished_at?: string | null;
          id?: string;
          job_type: string;
          metadata?: Json;
          records_created?: number;
          records_failed?: number;
          records_processed?: number;
          records_skipped?: number;
          records_total?: number;
          records_updated?: number;
          retry_of?: string | null;
          source_id: string;
          source_payload?: Json | null;
          started_at?: string | null;
          status?: string;
          triggered_by?: string | null;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          dry_run?: boolean;
          error_message?: string | null;
          file_format?: string | null;
          file_name?: string | null;
          finished_at?: string | null;
          id?: string;
          job_type?: string;
          metadata?: Json;
          records_created?: number;
          records_failed?: number;
          records_processed?: number;
          records_skipped?: number;
          records_total?: number;
          records_updated?: number;
          retry_of?: string | null;
          source_id?: string;
          source_payload?: Json | null;
          started_at?: string | null;
          status?: string;
          triggered_by?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "data_import_jobs_source_id_fkey";
            columns: ["source_id"];
            isOneToOne: false;
            referencedRelation: "data_sources";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "data_import_jobs_triggered_by_fkey";
            columns: ["triggered_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      data_sources: {
        Row: {
          base_url: string | null;
          config: Json;
          connector_key: string | null;
          created_at: string;
          description: string | null;
          id: string;
          is_active: boolean;
          name: string;
          slug: string;
          source_type: string;
          updated_at: string;
        };
        Insert: {
          base_url?: string | null;
          config?: Json;
          connector_key?: string | null;
          created_at?: string;
          description?: string | null;
          id?: string;
          is_active?: boolean;
          name: string;
          slug: string;
          source_type: string;
          updated_at?: string;
        };
        Update: {
          base_url?: string | null;
          config?: Json;
          connector_key?: string | null;
          created_at?: string;
          description?: string | null;
          id?: string;
          is_active?: boolean;
          name?: string;
          slug?: string;
          source_type?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      flyer_pages: {
        Row: {
          created_at: string;
          flyer_id: string;
          height_px: number | null;
          id: string;
          image_url: string | null;
          page_number: number;
          updated_at: string;
          width_px: number | null;
        };
        Insert: {
          created_at?: string;
          flyer_id: string;
          height_px?: number | null;
          id?: string;
          image_url?: string | null;
          page_number: number;
          updated_at?: string;
          width_px?: number | null;
        };
        Update: {
          created_at?: string;
          flyer_id?: string;
          height_px?: number | null;
          id?: string;
          image_url?: string | null;
          page_number?: number;
          updated_at?: string;
          width_px?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "flyer_pages_flyer_id_fkey";
            columns: ["flyer_id"];
            isOneToOne: false;
            referencedRelation: "flyers";
            referencedColumns: ["id"];
          },
        ];
      };
      flyers: {
        Row: {
          cover_image_url: string | null;
          created_at: string;
          imported_at: string | null;
          source_reference: string | null;
          description_ar: string | null;
          description_en: string | null;
          id: string;
          published_at: string | null;
          source_id: string | null;
          source_url: string | null;
          status: string;
          supermarket_id: string;
          title_ar: string;
          title_en: string;
          updated_at: string;
          valid_from: string;
          valid_to: string;
        };
        Insert: {
          cover_image_url?: string | null;
          created_at?: string;
          imported_at?: string | null;
          source_reference?: string | null;
          description_ar?: string | null;
          description_en?: string | null;
          id?: string;
          published_at?: string | null;
          source_id?: string | null;
          source_url?: string | null;
          status?: string;
          supermarket_id: string;
          title_ar: string;
          title_en: string;
          updated_at?: string;
          valid_from: string;
          valid_to: string;
        };
        Update: {
          cover_image_url?: string | null;
          created_at?: string;
          imported_at?: string | null;
          source_reference?: string | null;
          description_ar?: string | null;
          description_en?: string | null;
          id?: string;
          published_at?: string | null;
          source_id?: string | null;
          source_url?: string | null;
          status?: string;
          supermarket_id?: string;
          title_ar?: string;
          title_en?: string;
          updated_at?: string;
          valid_from?: string;
          valid_to?: string;
        };
        Relationships: [
          {
            foreignKeyName: "flyers_supermarket_id_fkey";
            columns: ["supermarket_id"];
            isOneToOne: false;
            referencedRelation: "supermarkets";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "flyers_source_id_fkey";
            columns: ["source_id"];
            isOneToOne: false;
            referencedRelation: "data_sources";
            referencedColumns: ["id"];
          },
        ];
      };
      guest_carts: {
        Row: {
          created_at: string;
          currency: string;
          expires_at: string;
          id: string;
          status: string;
          token: string;
          updated_at: string;
          user_id: string | null;
        };
        Insert: {
          created_at?: string;
          currency?: string;
          expires_at?: string;
          id?: string;
          status?: string;
          token?: string;
          updated_at?: string;
          user_id?: string | null;
        };
        Update: {
          created_at?: string;
          currency?: string;
          expires_at?: string;
          id?: string;
          status?: string;
          token?: string;
          updated_at?: string;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "guest_carts_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      navigation_edges: {
        Row: {
          created_at: string;
          distance_m: number | null;
          from_node_id: string;
          id: string;
          is_accessible: boolean;
          is_bidirectional: boolean;
          store_map_id: string;
          to_node_id: string;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          distance_m?: number | null;
          from_node_id: string;
          id?: string;
          is_accessible?: boolean;
          is_bidirectional?: boolean;
          store_map_id: string;
          to_node_id: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          distance_m?: number | null;
          from_node_id?: string;
          id?: string;
          is_accessible?: boolean;
          is_bidirectional?: boolean;
          store_map_id?: string;
          to_node_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "navigation_edges_from_node_fk";
            columns: ["from_node_id", "store_map_id"];
            isOneToOne: false;
            referencedRelation: "navigation_nodes";
            referencedColumns: ["id", "store_map_id"];
          },
          {
            foreignKeyName: "navigation_edges_store_map_id_fkey";
            columns: ["store_map_id"];
            isOneToOne: false;
            referencedRelation: "store_maps";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "navigation_edges_to_node_fk";
            columns: ["to_node_id", "store_map_id"];
            isOneToOne: false;
            referencedRelation: "navigation_nodes";
            referencedColumns: ["id", "store_map_id"];
          },
        ];
      };
      navigation_nodes: {
        Row: {
          created_at: string;
          id: string;
          is_walkable: boolean;
          label: string | null;
          node_type: string;
          store_map_id: string;
          store_section_id: string | null;
          updated_at: string;
          x: number;
          y: number;
        };
        Insert: {
          created_at?: string;
          id?: string;
          is_walkable?: boolean;
          label?: string | null;
          node_type?: string;
          store_map_id: string;
          store_section_id?: string | null;
          updated_at?: string;
          x: number;
          y: number;
        };
        Update: {
          created_at?: string;
          id?: string;
          is_walkable?: boolean;
          label?: string | null;
          node_type?: string;
          store_map_id?: string;
          store_section_id?: string | null;
          updated_at?: string;
          x?: number;
          y?: number;
        };
        Relationships: [
          {
            foreignKeyName: "navigation_nodes_store_map_id_fkey";
            columns: ["store_map_id"];
            isOneToOne: false;
            referencedRelation: "store_maps";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "navigation_nodes_store_section_id_fkey";
            columns: ["store_section_id"];
            isOneToOne: false;
            referencedRelation: "store_sections";
            referencedColumns: ["id"];
          },
        ];
      };
      offers: {
        Row: {
          branch_id: string | null;
          created_at: string;
          currency: string;
          discount_percent: number | null;
          flyer_id: string | null;
          flyer_page_id: string | null;
          id: string;
          is_active: boolean;
          offer_price: number;
          price_verified_at: string | null;
          product_id: string;
          regular_price: number | null;
          imported_at: string | null;
          source_id: string | null;
          source_reference: string | null;
          source_url: string | null;
          supermarket_id: string;
          title_ar: string | null;
          title_en: string | null;
          updated_at: string;
          valid_from: string;
          valid_to: string;
          verified_by: string | null;
        };
        Insert: {
          branch_id?: string | null;
          created_at?: string;
          currency?: string;
          flyer_id?: string | null;
          flyer_page_id?: string | null;
          id?: string;
          is_active?: boolean;
          offer_price: number;
          price_verified_at?: string | null;
          product_id: string;
          regular_price?: number | null;
          imported_at?: string | null;
          source_id?: string | null;
          source_reference?: string | null;
          source_url?: string | null;
          supermarket_id: string;
          title_ar?: string | null;
          title_en?: string | null;
          updated_at?: string;
          valid_from: string;
          valid_to: string;
          verified_by?: string | null;
        };
        Update: {
          branch_id?: string | null;
          created_at?: string;
          currency?: string;
          flyer_id?: string | null;
          flyer_page_id?: string | null;
          id?: string;
          is_active?: boolean;
          offer_price?: number;
          price_verified_at?: string | null;
          product_id?: string;
          regular_price?: number | null;
          imported_at?: string | null;
          source_id?: string | null;
          source_reference?: string | null;
          source_url?: string | null;
          supermarket_id?: string;
          title_ar?: string | null;
          title_en?: string | null;
          updated_at?: string;
          valid_from?: string;
          valid_to?: string;
          verified_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "offers_branch_supermarket_fk";
            columns: ["branch_id", "supermarket_id"];
            isOneToOne: false;
            referencedRelation: "branches";
            referencedColumns: ["id", "supermarket_id"];
          },
          {
            foreignKeyName: "offers_flyer_id_fkey";
            columns: ["flyer_id"];
            isOneToOne: false;
            referencedRelation: "flyers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "offers_flyer_page_id_fkey";
            columns: ["flyer_page_id"];
            isOneToOne: false;
            referencedRelation: "flyer_pages";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "offers_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "offers_source_id_fkey";
            columns: ["source_id"];
            isOneToOne: false;
            referencedRelation: "data_sources";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "offers_supermarket_id_fkey";
            columns: ["supermarket_id"];
            isOneToOne: false;
            referencedRelation: "supermarkets";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "offers_verified_by_fkey";
            columns: ["verified_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      permissions: {
        Row: {
          code: string;
          created_at: string;
          description: string | null;
          id: string;
          updated_at: string;
        };
        Insert: {
          code: string;
          created_at?: string;
          description?: string | null;
          id?: string;
          updated_at?: string;
        };
        Update: {
          code?: string;
          created_at?: string;
          description?: string | null;
          id?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      price_history: {
        Row: {
          branch_id: string | null;
          change_type: string;
          currency: string;
          id: string;
          is_in_stock: boolean;
          price: number;
          price_verified_at: string | null;
          product_id: string;
          product_price_id: string | null;
          recorded_at: string;
          source_id: string | null;
          supermarket_id: string;
        };
        Insert: {
          branch_id?: string | null;
          change_type?: string;
          currency?: string;
          id?: string;
          is_in_stock?: boolean;
          price: number;
          price_verified_at?: string | null;
          product_id: string;
          product_price_id?: string | null;
          recorded_at?: string;
          source_id?: string | null;
          supermarket_id: string;
        };
        Update: {
          branch_id?: string | null;
          change_type?: string;
          currency?: string;
          id?: string;
          is_in_stock?: boolean;
          price?: number;
          price_verified_at?: string | null;
          product_id?: string;
          product_price_id?: string | null;
          recorded_at?: string;
          source_id?: string | null;
          supermarket_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "price_history_branch_id_fkey";
            columns: ["branch_id"];
            isOneToOne: false;
            referencedRelation: "branches";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "price_history_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "price_history_supermarket_id_fkey";
            columns: ["supermarket_id"];
            isOneToOne: false;
            referencedRelation: "supermarkets";
            referencedColumns: ["id"];
          },
        ];
      };
      product_locations: {
        Row: {
          created_at: string;
          id: string;
          is_primary: boolean;
          notes: string | null;
          product_id: string;
          shelf_label: string | null;
          store_section_id: string;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          is_primary?: boolean;
          notes?: string | null;
          product_id: string;
          shelf_label?: string | null;
          store_section_id: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          is_primary?: boolean;
          notes?: string | null;
          product_id?: string;
          shelf_label?: string | null;
          store_section_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "product_locations_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "product_locations_store_section_id_fkey";
            columns: ["store_section_id"];
            isOneToOne: false;
            referencedRelation: "store_sections";
            referencedColumns: ["id"];
          },
        ];
      };
      product_prices: {
        Row: {
          branch_id: string | null;
          created_at: string;
          currency: string;
          id: string;
          is_in_stock: boolean;
          notes: string | null;
          price: number;
          imported_at: string | null;
          price_verified_at: string | null;
          product_id: string;
          source_id: string | null;
          source_reference: string | null;
          source_url: string | null;
          supermarket_id: string;
          updated_at: string;
          verified_by: string | null;
        };
        Insert: {
          branch_id?: string | null;
          created_at?: string;
          currency?: string;
          id?: string;
          is_in_stock?: boolean;
          notes?: string | null;
          price: number;
          imported_at?: string | null;
          price_verified_at?: string | null;
          product_id: string;
          source_id?: string | null;
          source_reference?: string | null;
          source_url?: string | null;
          supermarket_id: string;
          updated_at?: string;
          verified_by?: string | null;
        };
        Update: {
          branch_id?: string | null;
          created_at?: string;
          currency?: string;
          id?: string;
          is_in_stock?: boolean;
          notes?: string | null;
          price?: number;
          imported_at?: string | null;
          price_verified_at?: string | null;
          product_id?: string;
          source_id?: string | null;
          source_reference?: string | null;
          source_url?: string | null;
          supermarket_id?: string;
          updated_at?: string;
          verified_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "product_prices_branch_supermarket_fk";
            columns: ["branch_id", "supermarket_id"];
            isOneToOne: false;
            referencedRelation: "branches";
            referencedColumns: ["id", "supermarket_id"];
          },
          {
            foreignKeyName: "product_prices_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "product_prices_source_id_fkey";
            columns: ["source_id"];
            isOneToOne: false;
            referencedRelation: "data_sources";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "product_prices_supermarket_id_fkey";
            columns: ["supermarket_id"];
            isOneToOne: false;
            referencedRelation: "supermarkets";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "product_prices_verified_by_fkey";
            columns: ["verified_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      products: {
        Row: {
          barcode: string | null;
          brand: string | null;
          category_id: string | null;
          created_at: string;
          description_ar: string | null;
          description_en: string | null;
          id: string;
          image_url: string | null;
          is_active: boolean;
          name_ar: string;
          name_en: string;
          quantity: number;
          slug: string;
          unit: string;
          updated_at: string;
        };
        Insert: {
          barcode?: string | null;
          brand?: string | null;
          category_id?: string | null;
          created_at?: string;
          description_ar?: string | null;
          description_en?: string | null;
          id?: string;
          image_url?: string | null;
          is_active?: boolean;
          name_ar: string;
          name_en: string;
          quantity?: number;
          slug: string;
          unit: string;
          updated_at?: string;
        };
        Update: {
          barcode?: string | null;
          brand?: string | null;
          category_id?: string | null;
          created_at?: string;
          description_ar?: string | null;
          description_en?: string | null;
          id?: string;
          image_url?: string | null;
          is_active?: boolean;
          name_ar?: string;
          name_en?: string;
          quantity?: number;
          slug?: string;
          unit?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "products_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          avatar_url: string | null;
          created_at: string;
          full_name: string | null;
          id: string;
          is_active: boolean;
          phone: string | null;
          preferred_locale: string;
          updated_at: string;
        };
        Insert: {
          avatar_url?: string | null;
          created_at?: string;
          full_name?: string | null;
          id: string;
          is_active?: boolean;
          phone?: string | null;
          preferred_locale?: string;
          updated_at?: string;
        };
        Update: {
          avatar_url?: string | null;
          created_at?: string;
          full_name?: string | null;
          id?: string;
          is_active?: boolean;
          phone?: string | null;
          preferred_locale?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      role_permissions: {
        Row: {
          created_at: string;
          permission_id: string;
          role_id: string;
        };
        Insert: {
          created_at?: string;
          permission_id: string;
          role_id: string;
        };
        Update: {
          created_at?: string;
          permission_id?: string;
          role_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "role_permissions_permission_id_fkey";
            columns: ["permission_id"];
            isOneToOne: false;
            referencedRelation: "permissions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "role_permissions_role_id_fkey";
            columns: ["role_id"];
            isOneToOne: false;
            referencedRelation: "roles";
            referencedColumns: ["id"];
          },
        ];
      };
      roles: {
        Row: {
          created_at: string;
          description: string | null;
          id: string;
          is_system: boolean;
          name: string;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          description?: string | null;
          id?: string;
          is_system?: boolean;
          name: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          description?: string | null;
          id?: string;
          is_system?: boolean;
          name?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      store_maps: {
        Row: {
          branch_id: string;
          created_at: string;
          floor_plan_url: string | null;
          height_m: number | null;
          id: string;
          is_active: boolean;
          name_ar: string;
          name_en: string;
          updated_at: string;
          width_m: number | null;
        };
        Insert: {
          branch_id: string;
          created_at?: string;
          floor_plan_url?: string | null;
          height_m?: number | null;
          id?: string;
          is_active?: boolean;
          name_ar: string;
          name_en: string;
          updated_at?: string;
          width_m?: number | null;
        };
        Update: {
          branch_id?: string;
          created_at?: string;
          floor_plan_url?: string | null;
          height_m?: number | null;
          id?: string;
          is_active?: boolean;
          name_ar?: string;
          name_en?: string;
          updated_at?: string;
          width_m?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "store_maps_branch_id_fkey";
            columns: ["branch_id"];
            isOneToOne: false;
            referencedRelation: "branches";
            referencedColumns: ["id"];
          },
        ];
      };
      store_sections: {
        Row: {
          category_id: string | null;
          code: string | null;
          created_at: string;
          display_order: number;
          height: number | null;
          id: string;
          name_ar: string;
          name_en: string;
          section_type: string;
          store_map_id: string;
          updated_at: string;
          width: number | null;
          x: number | null;
          y: number | null;
        };
        Insert: {
          category_id?: string | null;
          code?: string | null;
          created_at?: string;
          display_order?: number;
          height?: number | null;
          id?: string;
          name_ar: string;
          name_en: string;
          section_type?: string;
          store_map_id: string;
          updated_at?: string;
          width?: number | null;
          x?: number | null;
          y?: number | null;
        };
        Update: {
          category_id?: string | null;
          code?: string | null;
          created_at?: string;
          display_order?: number;
          height?: number | null;
          id?: string;
          name_ar?: string;
          name_en?: string;
          section_type?: string;
          store_map_id?: string;
          updated_at?: string;
          width?: number | null;
          x?: number | null;
          y?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "store_sections_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "store_sections_store_map_id_fkey";
            columns: ["store_map_id"];
            isOneToOne: false;
            referencedRelation: "store_maps";
            referencedColumns: ["id"];
          },
        ];
      };
      supermarket_managers: {
        Row: {
          assigned_at: string;
          assigned_by: string | null;
          supermarket_id: string;
          user_id: string;
        };
        Insert: {
          assigned_at?: string;
          assigned_by?: string | null;
          supermarket_id: string;
          user_id: string;
        };
        Update: {
          assigned_at?: string;
          assigned_by?: string | null;
          supermarket_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "supermarket_managers_assigned_by_fkey";
            columns: ["assigned_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "supermarket_managers_supermarket_id_fkey";
            columns: ["supermarket_id"];
            isOneToOne: false;
            referencedRelation: "supermarkets";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "supermarket_managers_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      supermarkets: {
        Row: {
          created_at: string;
          description_ar: string | null;
          description_en: string | null;
          display_order: number;
          id: string;
          is_active: boolean;
          logo_url: string | null;
          name_ar: string;
          name_en: string;
          slug: string;
          updated_at: string;
          website_url: string | null;
        };
        Insert: {
          created_at?: string;
          description_ar?: string | null;
          description_en?: string | null;
          display_order?: number;
          id?: string;
          is_active?: boolean;
          logo_url?: string | null;
          name_ar: string;
          name_en: string;
          slug: string;
          updated_at?: string;
          website_url?: string | null;
        };
        Update: {
          created_at?: string;
          description_ar?: string | null;
          description_en?: string | null;
          display_order?: number;
          id?: string;
          is_active?: boolean;
          logo_url?: string | null;
          name_ar?: string;
          name_en?: string;
          slug?: string;
          updated_at?: string;
          website_url?: string | null;
        };
        Relationships: [];
      };
      user_roles: {
        Row: {
          assigned_at: string;
          assigned_by: string | null;
          role_id: string;
          user_id: string;
        };
        Insert: {
          assigned_at?: string;
          assigned_by?: string | null;
          role_id: string;
          user_id: string;
        };
        Update: {
          assigned_at?: string;
          assigned_by?: string | null;
          role_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "user_roles_assigned_by_fkey";
            columns: ["assigned_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "user_roles_role_id_fkey";
            columns: ["role_id"];
            isOneToOne: false;
            referencedRelation: "roles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "user_roles_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      active_offers: {
        Row: {
          branch_emirate: string | null;
          branch_id: string | null;
          branch_name_ar: string | null;
          branch_name_en: string | null;
          category_slug: string | null;
          currency: string;
          discount_percent: number | null;
          flyer_id: string | null;
          flyer_page_id: string | null;
          id: string;
          offer_price: number;
          price_verified_at: string | null;
          product_brand: string | null;
          product_id: string;
          product_image_url: string | null;
          product_name_ar: string;
          product_name_en: string;
          product_quantity: number;
          product_slug: string;
          product_unit: string;
          regular_price: number | null;
          supermarket_id: string;
          supermarket_name_ar: string;
          supermarket_name_en: string;
          supermarket_slug: string;
          title_ar: string | null;
          title_en: string | null;
          valid_from: string;
          valid_to: string;
        };
        Relationships: [
          {
            foreignKeyName: "offers_branch_supermarket_fk";
            columns: ["branch_id", "supermarket_id"];
            isOneToOne: false;
            referencedRelation: "branches";
            referencedColumns: ["id", "supermarket_id"];
          },
          {
            foreignKeyName: "offers_flyer_id_fkey";
            columns: ["flyer_id"];
            isOneToOne: false;
            referencedRelation: "flyers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "offers_flyer_page_id_fkey";
            columns: ["flyer_page_id"];
            isOneToOne: false;
            referencedRelation: "flyer_pages";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "offers_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "offers_supermarket_id_fkey";
            columns: ["supermarket_id"];
            isOneToOne: false;
            referencedRelation: "supermarkets";
            referencedColumns: ["id"];
          },
        ];
      };
      comparison_statistics: {
        Row: {
          active_offer_count: number;
          avg_price: number;
          last_verified_at: string | null;
          max_price: number;
          min_price: number;
          price_spread: number;
          product_brand: string | null;
          product_id: string;
          product_name_ar: string;
          product_name_en: string;
          product_quantity: number;
          product_slug: string;
          product_unit: string;
          supermarket_count: number;
          verified_price_count: number;
        };
        Relationships: [
          {
            foreignKeyName: "products_category_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Functions: {
      admin_set_manager_supermarkets: {
        Args: { p_supermarket_ids: string[]; p_user_id: string };
        Returns: undefined;
      };
      admin_set_user_active: {
        Args: { p_is_active: boolean; p_user_id: string };
        Returns: undefined;
      };
      admin_set_user_roles: {
        Args: { p_role_ids: string[]; p_user_id: string };
        Returns: undefined;
      };
      catalog_filter_options: {
        Args: Record<PropertyKey, never>;
        Returns: {
          facet: string;
          value: string;
          label_en: string;
          label_ar: string;
          display_order: number;
        }[];
      };
      search_catalog_products: {
        Args: {
          p_query?: string | null;
          p_emirate?: string | null;
          p_supermarket?: string | null;
          p_category?: string | null;
          p_brand?: string | null;
          p_unit?: string | null;
          p_min_price?: number | null;
          p_max_price?: number | null;
          p_offer?: string | null;
          p_sort?: string | null;
          p_limit?: number | null;
          p_offset?: number | null;
        };
        Returns: {
          product_id: string;
          product_slug: string;
          name_en: string;
          name_ar: string;
          brand: string | null;
          barcode: string | null;
          unit: string;
          quantity: number;
          image_url: string | null;
          category_id: string | null;
          category_slug: string | null;
          category_name_en: string | null;
          category_name_ar: string | null;
          supermarket_id: string;
          supermarket_slug: string;
          supermarket_name_en: string;
          supermarket_name_ar: string;
          branch_id: string | null;
          branch_name_en: string | null;
          branch_name_ar: string | null;
          branch_emirate: string | null;
          lowest_price: number;
          offer_price: number | null;
          regular_price: number | null;
          discount_percent: number | null;
          is_offer: boolean;
          price_verified_at: string | null;
          last_updated: string;
          unit_price: number;
          unit_price_basis: string;
          store_count: number;
          is_demo: boolean;
          rank: number;
          total_count: number;
        }[];
      };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;
type PublicSchema = DatabaseWithoutInternals["public"];

export type Tables<
  PublicTableNameOrOptions extends
    | keyof (PublicSchema["Tables"] & PublicSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends PublicTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
    ? keyof (DatabaseWithoutInternals[PublicTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[PublicTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = PublicTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[PublicTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[PublicTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : PublicTableNameOrOptions extends keyof (PublicSchema["Tables"] &
        PublicSchema["Views"])
    ? (PublicSchema["Tables"] &
        PublicSchema["Views"])[PublicTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  PublicTableNameOrOptions extends
    | keyof PublicSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends PublicTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
    ? keyof DatabaseWithoutInternals[PublicTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = PublicTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : PublicTableNameOrOptions extends keyof PublicSchema["Tables"]
    ? PublicSchema["Tables"][PublicTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  PublicTableNameOrOptions extends
    | keyof PublicSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends PublicTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
    ? keyof DatabaseWithoutInternals[PublicTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = PublicTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : PublicTableNameOrOptions extends keyof PublicSchema["Tables"]
    ? PublicSchema["Tables"][PublicTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Views<
  ViewName extends keyof PublicSchema["Views"],
> = PublicSchema["Views"][ViewName]["Row"];

// Row aliases for common use.
export type Profile = Tables<"profiles">;
export type Role = Tables<"roles">;
export type Permission = Tables<"permissions">;
export type Supermarket = Tables<"supermarkets">;
export type SupermarketManager = Tables<"supermarket_managers">;
export type Branch = Tables<"branches">;
export type Category = Tables<"categories">;
export type Product = Tables<"products">;
export type ProductPrice = Tables<"product_prices">;
export type PriceHistory = Tables<"price_history">;
export type Flyer = Tables<"flyers">;
export type FlyerPage = Tables<"flyer_pages">;
export type Offer = Tables<"offers">;
export type ActiveOffer = Views<"active_offers">;
export type ComparisonStatistics = Views<"comparison_statistics">;
export type GuestCart = Tables<"guest_carts">;
export type CartItem = Tables<"cart_items">;
export type StoreMap = Tables<"store_maps">;
export type StoreSection = Tables<"store_sections">;
export type ProductLocation = Tables<"product_locations">;
export type NavigationNode = Tables<"navigation_nodes">;
export type NavigationEdge = Tables<"navigation_edges">;
export type DataSource = Tables<"data_sources">;
export type DataImportJob = Tables<"data_import_jobs">;
export type AuditLog = Tables<"audit_logs">;

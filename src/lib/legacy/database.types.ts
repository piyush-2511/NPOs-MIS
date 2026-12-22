/**
 * Database types. Regenerate after every migration with:
 *   npx supabase gen types typescript --local > src/lib/supabase/database.types.ts
 * (replaced in every phase that ships a migration). Hand-checked against migrations 0001–0009 of the Programs app.
 */
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type Timestamps = { created_at: string; updated_at: string; updated_by: string | null };

export type Database = {
  public: {
    Tables: {
      organizations: {
        Row: Timestamps & {
          id: string;
          name: string;
          slug: string;
          legal_form: 'trust' | 'society' | 'section8' | 'other';
          state: string;
          district: string | null;
          pan: string | null;
          fcra_registered: boolean;
          locale: 'en' | 'hi';
          status: 'active' | 'suspended' | 'closed';
          created_by: string | null;
        };
        Insert: never;
        Update: {
          name?: string;
          legal_form?: 'trust' | 'society' | 'section8' | 'other';
          state?: string;
          district?: string | null;
          pan?: string | null;
          fcra_registered?: boolean;
          locale?: 'en' | 'hi';
        };
        Relationships: [];
      };
      profiles: {
        Row: Timestamps & {
          id: string;
          full_name: string | null;
          email: string | null;
          locale: 'en' | 'hi';
          must_change_password: boolean;
          last_org_id: string | null;
          avatar_key: string | null;
        };
        Insert: { id: string; full_name?: string | null; locale?: 'en' | 'hi' };
        Update: {
          full_name?: string | null;
          locale?: 'en' | 'hi';
          last_org_id?: string | null;
          avatar_key?: string | null;
          must_change_password?: boolean;
        };
        Relationships: [];
      };
      organization_members: {
        Row: Timestamps & {
          id: string;
          organization_id: string;
          user_id: string;
          kind: 'email' | 'username';
          base_role: 'secretary' | 'admin' | 'finance' | 'member' | 'self_service';
          status: 'active' | 'deactivated';
          joined_at: string;
          deactivated_at: string | null;
          created_by: string | null;
          custom_fields: Json;
        };
        Insert: {
          organization_id: string;
          user_id: string;
          kind?: 'email' | 'username';
          base_role?: 'secretary' | 'admin' | 'finance' | 'member' | 'self_service';
          created_by?: string | null;
        };
        Update: {
          status?: 'active' | 'deactivated';
          base_role?: 'secretary' | 'admin' | 'finance' | 'member' | 'self_service';
          deactivated_at?: string | null;
          custom_fields?: Json;
        };
        Relationships: [
          {
            foreignKeyName: 'organization_members_organization_id_fkey';
            columns: ['organization_id'];
            isOneToOne: false;
            referencedRelation: 'organizations';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'organization_members_profile_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      username_accounts: {
        Row: {
          organization_id: string;
          username: string;
          user_id: string;
          created_at: string;
          created_by: string | null;
        };
        Insert: { organization_id: string; username: string; user_id: string; created_by?: string | null };
        Update: never;
        Relationships: [];
      };
      invitations: {
        Row: {
          id: string;
          organization_id: string;
          email: string;
          role_key: 'admin' | 'finance' | 'member' | 'self_service';
          role_id: string | null;
          scope: Json;
          token_hash: string;
          locale: 'en' | 'hi';
          expires_at: string;
          accepted_at: string | null;
          accepted_by: string | null;
          revoked_at: string | null;
          invited_by: string;
          created_at: string;
        };
        Insert: {
          organization_id: string;
          email: string;
          role_key?: 'admin' | 'finance' | 'member' | 'self_service';
          role_id?: string | null;
          scope?: Json;
          token_hash: string;
          locale?: 'en' | 'hi';
          expires_at?: string;
          invited_by?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'invitations_role_id_fkey';
            columns: ['role_id'];
            isOneToOne: false;
            referencedRelation: 'roles';
            referencedColumns: ['id'];
          },
        ];
        Update: { revoked_at?: string | null; role_id?: string | null };
      };
      platform_staff: {
        Row: {
          user_id: string;
          role: 'super_admin' | 'support' | 'billing' | 'readonly';
          active: boolean;
          created_at: string;
        };
        Insert: { user_id: string; role: 'super_admin' | 'support' | 'billing' | 'readonly'; active?: boolean };
        Update: { role?: 'super_admin' | 'support' | 'billing' | 'readonly'; active?: boolean };
        Relationships: [];
      };
      auth_events: {
        Row: {
          id: number;
          user_id: string | null;
          organization_id: string | null;
          event: AuthEvent;
          ip: string | null;
          user_agent: string | null;
          device_hash: string | null;
          created_at: string;
        };
        Insert: {
          user_id?: string | null;
          organization_id?: string | null;
          event: AuthEvent;
          ip?: string | null;
          user_agent?: string | null;
          device_hash?: string | null;
        };
        Update: never;
        Relationships: [];
      };

      permissions: {
        Row: { key: string; module: string; description: string; sensitive: boolean };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      roles: {
        Row: Timestamps & {
          id: string;
          organization_id: string | null;
          key: string | null;
          name: string;
          description: string | null;
          default_scope: 'all' | 'assigned' | 'own';
          requires_mfa: boolean;
          grants_all: boolean;
          is_system: boolean;
          cloned_from: string | null;
          created_by: string | null;
        };
        Insert: {
          organization_id: string;
          name: string;
          description?: string | null;
          default_scope?: 'all' | 'assigned' | 'own';
          requires_mfa?: boolean;
          cloned_from?: string | null;
        };
        Update: {
          name?: string;
          description?: string | null;
          default_scope?: 'all' | 'assigned' | 'own';
          requires_mfa?: boolean;
        };
        Relationships: [];
      };
      role_permissions: {
        Row: { role_id: string; permission_key: string };
        Insert: { role_id: string; permission_key: string };
        Update: never;
        Relationships: [
          {
            foreignKeyName: 'role_permissions_role_id_fkey';
            columns: ['role_id'];
            isOneToOne: false;
            referencedRelation: 'roles';
            referencedColumns: ['id'];
          },
        ];
      };
      member_roles: {
        Row: {
          member_id: string;
          role_id: string;
          organization_id: string;
          granted_by: string | null;
          granted_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [
          {
            foreignKeyName: 'member_roles_member_id_fkey';
            columns: ['member_id'];
            isOneToOne: false;
            referencedRelation: 'organization_members';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'member_roles_role_id_fkey';
            columns: ['role_id'];
            isOneToOne: false;
            referencedRelation: 'roles';
            referencedColumns: ['id'];
          },
        ];
      };
      member_scopes: {
        Row: {
          id: string;
          member_id: string;
          organization_id: string;
          scope_type: 'program' | 'branch';
          ref_id: string;
          created_at: string;
          created_by: string | null;
        };
        Insert: never;
        Update: never;
        Relationships: [
          {
            foreignKeyName: 'member_scopes_member_id_fkey';
            columns: ['member_id'];
            isOneToOne: false;
            referencedRelation: 'organization_members';
            referencedColumns: ['id'];
          },
        ];
      };
      positions: {
        Row: Timestamps & {
          id: string;
          organization_id: string;
          name: string;
          description: string | null;
          default_role_id: string | null;
          is_committee: boolean;
          is_secretary: boolean;
          created_by: string | null;
        };
        Insert: {
          organization_id: string;
          name: string;
          description?: string | null;
          default_role_id?: string | null;
          is_committee?: boolean;
        };
        Update: {
          name?: string;
          description?: string | null;
          default_role_id?: string | null;
          is_committee?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: 'positions_default_role_id_fkey';
            columns: ['default_role_id'];
            isOneToOne: false;
            referencedRelation: 'roles';
            referencedColumns: ['id'];
          },
        ];
      };
      position_holders: {
        Row: {
          id: string;
          position_id: string;
          member_id: string;
          organization_id: string;
          from_date: string;
          to_date: string | null;
          created_at: string;
          created_by: string | null;
        };
        Insert: { position_id: string; member_id: string; organization_id: string; from_date?: string };
        Update: { to_date?: string | null };
        Relationships: [
          {
            foreignKeyName: 'position_holders_position_id_fkey';
            columns: ['position_id'];
            isOneToOne: false;
            referencedRelation: 'positions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'position_holders_member_id_fkey';
            columns: ['member_id'];
            isOneToOne: false;
            referencedRelation: 'organization_members';
            referencedColumns: ['id'];
          },
        ];
      };
      audit_events: {
        Row: {
          id: number;
          organization_id: string | null;
          actor_id: string | null;
          actor_kind: 'user' | 'platform' | 'system';
          action: string;
          table_name: string | null;
          row_id: string | null;
          before: Json | null;
          after: Json | null;
          changed: string[] | null;
          note: string | null;
          created_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };

      lookup_lists: {
        Row: {
          key: string;
          module: string;
          label_en: string;
          label_hi: string;
          allow_custom: boolean;
          sort_order: number;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      lookup_values: {
        Row: Timestamps & {
          id: string;
          organization_id: string | null;
          list_key: string;
          value_key: string;
          label_en: string;
          label_hi: string | null;
          color: string | null;
          sort_order: number;
          active: boolean;
          import_batch_id: string | null;
          created_by: string | null;
        };
        Insert: {
          organization_id: string;
          list_key: string;
          value_key: string;
          label_en: string;
          label_hi?: string | null;
          color?: string | null;
          sort_order?: number;
          active?: boolean;
          import_batch_id?: string | null;
        };
        Update: {
          label_en?: string;
          label_hi?: string | null;
          color?: string | null;
          sort_order?: number;
          active?: boolean;
        };
        Relationships: [];
      };
      custom_field_definitions: {
        Row: Timestamps & {
          id: string;
          organization_id: string;
          entity: string;
          key: string;
          label_en: string;
          label_hi: string | null;
          type: CustomFieldType;
          options: Json;
          help_en: string | null;
          help_hi: string | null;
          required: boolean;
          show_in_table: boolean;
          filterable: boolean;
          section: string;
          sort_order: number;
          archived_at: string | null;
          created_by: string | null;
        };
        Insert: {
          organization_id: string;
          entity: string;
          key: string;
          label_en: string;
          label_hi?: string | null;
          type: CustomFieldType;
          options?: Json;
          help_en?: string | null;
          help_hi?: string | null;
          required?: boolean;
          show_in_table?: boolean;
          filterable?: boolean;
          section?: string;
          sort_order?: number;
        };
        Update: {
          label_en?: string;
          label_hi?: string | null;
          type?: CustomFieldType;
          options?: Json;
          help_en?: string | null;
          help_hi?: string | null;
          required?: boolean;
          show_in_table?: boolean;
          filterable?: boolean;
          section?: string;
          sort_order?: number;
          archived_at?: string | null;
        };
        Relationships: [];
      };
      field_settings: {
        Row: {
          organization_id: string;
          entity: string;
          field_key: string;
          label_en: string | null;
          label_hi: string | null;
          show_in_table: boolean | null;
          filterable: boolean | null;
          required: boolean | null;
          section: string | null;
          sort_order: number | null;
          updated_at: string;
          updated_by: string | null;
        };
        Insert: {
          organization_id: string;
          entity: string;
          field_key: string;
          label_en?: string | null;
          label_hi?: string | null;
          show_in_table?: boolean | null;
          filterable?: boolean | null;
          required?: boolean | null;
          section?: string | null;
          sort_order?: number | null;
        };
        Update: {
          label_en?: string | null;
          label_hi?: string | null;
          show_in_table?: boolean | null;
          filterable?: boolean | null;
          required?: boolean | null;
          section?: string | null;
          sort_order?: number | null;
        };
        Relationships: [];
      };
      number_series: {
        Row: {
          organization_id: string;
          series_key: string;
          period: string;
          prefix: string;
          pad: number;
          next_value: number;
          updated_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      storage_files: {
        Row: {
          id: string;
          organization_id: string;
          provider: 'r2' | 'drive' | 'local';
          object_key: string | null;
          drive_file_id: string | null;
          name: string;
          mime: string;
          size_bytes: number;
          sha256: string | null;
          entity: string | null;
          entity_id: string | null;
          purpose: string;
          status: 'pending' | 'ready' | 'deleted';
          uploaded_by: string | null;
          created_at: string;
          deleted_at: string | null;
        };
        Insert: {
          organization_id: string;
          provider: 'r2' | 'drive' | 'local';
          object_key?: string | null;
          drive_file_id?: string | null;
          name: string;
          mime: string;
          size_bytes: number;
          sha256?: string | null;
          entity?: string | null;
          entity_id?: string | null;
          purpose?: string;
          status?: 'pending';
          uploaded_by?: string;
        };
        Update: {
          status?: 'pending' | 'ready' | 'deleted';
          deleted_at?: string | null;
          drive_file_id?: string | null;
          sha256?: string | null;
          size_bytes?: number;
        };
        Relationships: [];
      };
      drive_connections: {
        Row: {
          organization_id: string;
          google_email: string;
          refresh_token_enc: string;
          folder_id: string | null;
          status: 'connected' | 'revoked' | 'error';
          connected_by: string | null;
          connected_at: string;
          last_error: string | null;
        };
        Insert: {
          organization_id: string;
          google_email: string;
          refresh_token_enc: string;
          folder_id?: string | null;
          status?: 'connected' | 'revoked' | 'error';
          connected_by?: string | null;
          connected_at?: string;
        };
        Update: {
          google_email?: string;
          refresh_token_enc?: string;
          folder_id?: string | null;
          status?: 'connected' | 'revoked' | 'error';
          last_error?: string | null;
          connected_at?: string;
          connected_by?: string | null;
        };
        Relationships: [];
      };
      import_jobs: {
        Row: {
          id: string;
          organization_id: string;
          entity: string;
          status: ImportStatus;
          file_name: string;
          headers: string[];
          rows: Json | null;
          mapping: Json;
          total_rows: number;
          valid_rows: number;
          error_rows: number;
          committed_rows: number;
          errors: Json;
          created_by: string;
          created_at: string;
          committed_at: string | null;
          undo_until: string | null;
          undone_at: string | null;
        };
        Insert: {
          organization_id: string;
          entity: string;
          file_name: string;
          headers?: string[];
          rows?: Json | null;
          total_rows?: number;
        };
        Update: {
          status?: ImportStatus;
          rows?: Json | null;
          mapping?: Json;
          valid_rows?: number;
          error_rows?: number;
          committed_rows?: number;
          errors?: Json;
          committed_at?: string | null;
          undo_until?: string | null;
          undone_at?: string | null;
        };
        Relationships: [];
      };
      notifications: {
        Row: {
          id: string;
          organization_id: string | null;
          user_id: string;
          kind: string;
          title: string;
          body: string | null;
          link: string | null;
          read_at: string | null;
          emailed_at: string | null;
          created_at: string;
        };
        Insert: {
          organization_id?: string | null;
          user_id: string;
          kind: string;
          title: string;
          body?: string | null;
          link?: string | null;
        };
        Update: { read_at?: string | null; emailed_at?: string | null };
        Relationships: [];
      };
      notification_prefs: {
        Row: { user_id: string; digest_enabled: boolean; email_enabled: boolean; updated_at: string };
        Insert: { user_id: string; digest_enabled?: boolean; email_enabled?: boolean };
        Update: { digest_enabled?: boolean; email_enabled?: boolean };
        Relationships: [];
      };
      saved_views: {
        Row: {
          id: string;
          organization_id: string;
          user_id: string;
          entity: string;
          name: string;
          state: Json;
          shared: boolean;
          created_at: string;
        };
        Insert: { organization_id: string; entity: string; name: string; state: Json; shared?: boolean };
        Update: { name?: string; state?: Json; shared?: boolean };
        Relationships: [];
      };
      report_definitions: {
        Row: Timestamps & {
          id: string;
          organization_id: string;
          name: string;
          entity: string;
          config: Json;
          shared: boolean;
          created_by: string | null;
        };
        Insert: { organization_id: string; name: string; entity: string; config: Json; shared?: boolean };
        Update: { name?: string; config?: Json; shared?: boolean };
        Relationships: [];
      };
      jobs_log: {
        Row: {
          id: number;
          organization_id: string | null;
          job_name: string;
          run_id: string | null;
          status: 'started' | 'succeeded' | 'failed';
          attempt: number;
          error: string | null;
          started_at: string;
          finished_at: string | null;
        };
        Insert: {
          organization_id?: string | null;
          job_name: string;
          run_id?: string | null;
          status: 'started' | 'succeeded' | 'failed';
          attempt?: number;
          error?: string | null;
          finished_at?: string | null;
        };
        Update: { status?: 'started' | 'succeeded' | 'failed'; error?: string | null; finished_at?: string | null };
        Relationships: [];
      };
      ai_runs: {
        Row: {
          id: string;
          organization_id: string;
          purpose: string;
          input_hash: string;
          model: string;
          output: Json;
          units: number;
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          organization_id: string;
          purpose: string;
          input_hash: string;
          model: string;
          output: Json;
          units?: number;
          created_by?: string | null;
        };
        Update: never;
        Relationships: [];
      };
      ai_usage: {
        Row: { organization_id: string; month: string; units: number };
        Insert: never;
        Update: never;
        Relationships: [];
      };

      plans: {
        Row: {
          key: string;
          name: string;
          description: string | null;
          monthly_paise: number;
          annual_paise: number;
          extra_seat_paise: number;
          donation_fee_bps: number;
          donation_fee_cap_paise: number;
          is_public: boolean;
          active: boolean;
          sort_order: number;
          updated_at: string;
        };
        Insert: {
          key: string;
          name: string;
          description?: string | null;
          monthly_paise: number;
          annual_paise: number;
          extra_seat_paise?: number;
          donation_fee_bps?: number;
          donation_fee_cap_paise?: number;
          is_public?: boolean;
          active?: boolean;
          sort_order?: number;
        };
        Update: {
          name?: string;
          description?: string | null;
          monthly_paise?: number;
          annual_paise?: number;
          extra_seat_paise?: number;
          donation_fee_bps?: number;
          donation_fee_cap_paise?: number;
          is_public?: boolean;
          active?: boolean;
          sort_order?: number;
        };
        Relationships: [];
      };
      plan_limits: {
        Row: { plan_key: string; limit_key: LimitKey; value: number | null };
        Insert: { plan_key: string; limit_key: LimitKey; value: number | null };
        Update: { value?: number | null };
        Relationships: [
          {
            foreignKeyName: 'plan_limits_plan_key_fkey';
            columns: ['plan_key'];
            isOneToOne: false;
            referencedRelation: 'plans';
            referencedColumns: ['key'];
          },
        ];
      };
      plan_modules: {
        Row: { plan_key: string; module: string };
        Insert: { plan_key: string; module: string };
        Update: never;
        Relationships: [
          {
            foreignKeyName: 'plan_modules_plan_key_fkey';
            columns: ['plan_key'];
            isOneToOne: false;
            referencedRelation: 'plans';
            referencedColumns: ['key'];
          },
        ];
      };
      subscriptions: {
        Row: {
          organization_id: string;
          plan_key: string;
          billing_period: 'monthly' | 'annual';
          status: SubscriptionStatus;
          trial_ends_at: string | null;
          current_period_start: string | null;
          current_period_end: string | null;
          pending_plan_key: string | null;
          plan_chosen: boolean;
          read_only_since: string | null;
          cancelled_at: string | null;
          export_until: string | null;
          console_notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          organization_id: string;
          plan_key: string;
          status?: SubscriptionStatus;
          trial_ends_at?: string | null;
        };
        Update: {
          plan_key?: string;
          billing_period?: 'monthly' | 'annual';
          status?: SubscriptionStatus;
          trial_ends_at?: string | null;
          current_period_start?: string | null;
          current_period_end?: string | null;
          pending_plan_key?: string | null;
          plan_chosen?: boolean;
          read_only_since?: string | null;
          cancelled_at?: string | null;
          export_until?: string | null;
          console_notes?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'subscriptions_plan_key_fkey';
            columns: ['plan_key'];
            isOneToOne: false;
            referencedRelation: 'plans';
            referencedColumns: ['key'];
          },
          {
            foreignKeyName: 'subscriptions_organization_id_fkey';
            columns: ['organization_id'];
            isOneToOne: true;
            referencedRelation: 'organizations';
            referencedColumns: ['id'];
          },
        ];
      };
      usage_records: {
        Row: {
          id: string;
          organization_id: string;
          kind: UsageKind;
          description: string;
          quantity: number;
          amount_paise: number;
          occurred_at: string;
          invoice_id: string | null;
          created_by: string | null;
        };
        Insert: {
          organization_id: string;
          kind: UsageKind;
          description: string;
          quantity?: number;
          amount_paise: number;
          occurred_at?: string;
          created_by?: string | null;
        };
        Update: { invoice_id?: string | null };
        Relationships: [];
      };
      invoices: {
        Row: {
          id: string;
          organization_id: string;
          number: string | null;
          status: InvoiceStatus;
          period_start: string;
          period_end: string;
          plan_key: string | null;
          issued_at: string | null;
          due_at: string | null;
          subtotal_paise: number;
          credit_paise: number;
          gst_rate_bps: number;
          gst_paise: number;
          total_paise: number;
          paid_paise: number;
          paid_at: string | null;
          pdf_file_id: string | null;
          notes: string | null;
          reminders_sent: string[];
          created_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          number?: string | null;
          status?: InvoiceStatus;
          period_start: string;
          period_end: string;
          plan_key?: string | null;
          issued_at?: string | null;
          due_at?: string | null;
          subtotal_paise?: number;
          credit_paise?: number;
          gst_rate_bps?: number;
          gst_paise?: number;
          total_paise?: number;
          notes?: string | null;
        };
        Update: {
          status?: InvoiceStatus;
          number?: string | null;
          issued_at?: string | null;
          due_at?: string | null;
          paid_paise?: number;
          paid_at?: string | null;
          pdf_file_id?: string | null;
          reminders_sent?: string[];
          subtotal_paise?: number;
          credit_paise?: number;
          gst_rate_bps?: number;
          gst_paise?: number;
          total_paise?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'invoices_organization_id_fkey';
            columns: ['organization_id'];
            isOneToOne: false;
            referencedRelation: 'organizations';
            referencedColumns: ['id'];
          },
        ];
      };
      invoice_lines: {
        Row: {
          id: string;
          invoice_id: string;
          kind: InvoiceLineKind;
          description: string;
          quantity: number;
          unit_paise: number;
          amount_paise: number;
          sort_order: number;
        };
        Insert: {
          invoice_id: string;
          kind: InvoiceLineKind;
          description: string;
          quantity?: number;
          unit_paise: number;
          amount_paise: number;
          sort_order?: number;
        };
        Update: never;
        Relationships: [
          {
            foreignKeyName: 'invoice_lines_invoice_id_fkey';
            columns: ['invoice_id'];
            isOneToOne: false;
            referencedRelation: 'invoices';
            referencedColumns: ['id'];
          },
        ];
      };
      billing_payments: {
        Row: {
          id: string;
          invoice_id: string;
          organization_id: string;
          amount_paise: number;
          method: 'upi' | 'bank' | 'cheque' | 'other';
          utr: string;
          paid_on: string;
          status: 'submitted' | 'confirmed' | 'rejected';
          submitted_by: string | null;
          submitted_at: string;
          confirmed_by: string | null;
          confirmed_at: string | null;
          note: string | null;
        };
        Insert: {
          invoice_id: string;
          organization_id: string;
          amount_paise: number;
          method: 'upi' | 'bank' | 'cheque' | 'other';
          utr: string;
          paid_on: string;
          status?: 'submitted' | 'confirmed' | 'rejected';
          submitted_by?: string | null;
          confirmed_by?: string | null;
          confirmed_at?: string | null;
          note?: string | null;
        };
        Update: {
          status?: 'submitted' | 'confirmed' | 'rejected';
          confirmed_by?: string | null;
          confirmed_at?: string | null;
          note?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'billing_payments_invoice_id_fkey';
            columns: ['invoice_id'];
            isOneToOne: false;
            referencedRelation: 'invoices';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'billing_payments_organization_id_fkey';
            columns: ['organization_id'];
            isOneToOne: false;
            referencedRelation: 'organizations';
            referencedColumns: ['id'];
          },
        ];
      };
      credit_notes: {
        Row: {
          id: string;
          organization_id: string;
          invoice_id: string | null;
          number: string;
          amount_paise: number;
          reason: string;
          applied_invoice_id: string | null;
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          organization_id: string;
          invoice_id?: string | null;
          number: string;
          amount_paise: number;
          reason: string;
          created_by?: string | null;
        };
        Update: { applied_invoice_id?: string | null };
        Relationships: [];
      };
      support_grants: {
        Row: {
          id: string;
          organization_id: string;
          granted_by: string | null;
          access: 'read';
          reason: string;
          break_glass: boolean;
          requested_by: string | null;
          granted_at: string;
          expires_at: string;
          revoked_at: string | null;
          revoked_by: string | null;
        };
        Insert: {
          organization_id: string;
          granted_by?: string | null;
          reason: string;
          break_glass?: boolean;
          requested_by?: string | null;
          expires_at: string;
        };
        Update: { revoked_at?: string | null; revoked_by?: string | null };
        Relationships: [];
      };
      support_access_log: {
        Row: { id: number; grant_id: string; organization_id: string; staff_user_id: string; view: string; at: string };
        Insert: { grant_id: string; organization_id: string; staff_user_id: string; view: string };
        Update: never;
        Relationships: [];
      };
      support_tickets: {
        Row: {
          id: string;
          organization_id: string | null;
          created_by: string | null;
          subject: string;
          body: string;
          page: string | null;
          status: 'open' | 'waiting' | 'closed';
          priority: 'low' | 'normal' | 'high';
          staff_reply: string | null;
          replied_at: string | null;
          assigned_to: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          organization_id?: string | null;
          subject: string;
          body: string;
          page?: string | null;
          priority?: 'low' | 'normal' | 'high';
        };
        Update: {
          status?: 'open' | 'waiting' | 'closed';
          priority?: 'low' | 'normal' | 'high';
          staff_reply?: string | null;
          replied_at?: string | null;
          assigned_to?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'support_tickets_organization_id_fkey';
            columns: ['organization_id'];
            isOneToOne: false;
            referencedRelation: 'organizations';
            referencedColumns: ['id'];
          },
        ];
      };
      feature_flags: {
        Row: {
          id: string;
          key: string;
          organization_id: string | null;
          enabled: boolean;
          note: string | null;
          updated_by: string | null;
          updated_at: string;
        };
        Insert: { key: string; organization_id?: string | null; enabled?: boolean; note?: string | null };
        Update: { enabled?: boolean; note?: string | null };
        Relationships: [
          {
            foreignKeyName: 'feature_flags_organization_id_fkey';
            columns: ['organization_id'];
            isOneToOne: false;
            referencedRelation: 'organizations';
            referencedColumns: ['id'];
          },
        ];
      };
      announcements: {
        Row: {
          id: string;
          title_en: string;
          title_hi: string | null;
          body_en: string | null;
          body_hi: string | null;
          tone: 'info' | 'warn';
          plan_key: string | null;
          starts_at: string;
          ends_at: string;
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          title_en: string;
          title_hi?: string | null;
          body_en?: string | null;
          body_hi?: string | null;
          tone?: 'info' | 'warn';
          plan_key?: string | null;
          starts_at?: string;
          ends_at: string;
        };
        Update: {
          title_en?: string;
          title_hi?: string | null;
          body_en?: string | null;
          body_hi?: string | null;
          tone?: 'info' | 'warn';
          plan_key?: string | null;
          starts_at?: string;
          ends_at?: string;
        };
        Relationships: [];
      };
      platform_audit_events: {
        Row: {
          id: number;
          staff_user_id: string | null;
          action: string;
          organization_id: string | null;
          target: string | null;
          details: Json | null;
          at: string;
        };
        Insert: {
          staff_user_id?: string | null;
          action: string;
          organization_id?: string | null;
          target?: string | null;
          details?: Json | null;
        };
        Update: never;
        Relationships: [
          {
            foreignKeyName: 'platform_audit_events_organization_id_fkey';
            columns: ['organization_id'];
            isOneToOne: false;
            referencedRelation: 'organizations';
            referencedColumns: ['id'];
          },
        ];
      };
      branches: {
        Row: {
          id: string;
          organization_id: string;
          name: string;
          code: string | null;
          kind: BranchKind;
          address: string | null;
          state: string | null;
          district: string | null;
          pincode: string | null;
          phone: string | null;
          head_member_id: string | null;
          opened_on: string | null;
          status: 'active' | 'closed';
          custom_fields: Json;
          import_batch_id: string | null;
          created_at: string;
          created_by: string | null;
          updated_at: string;
          updated_by: string | null;
          deleted_at: string | null;
        };
        Insert: {
          organization_id: string;
          name: string;
          code?: string | null;
          kind?: BranchKind;
          address?: string | null;
          state?: string | null;
          district?: string | null;
          pincode?: string | null;
          phone?: string | null;
          head_member_id?: string | null;
          opened_on?: string | null;
          status?: 'active' | 'closed';
          custom_fields?: Json;
          import_batch_id?: string | null;
          deleted_at?: string | null;
        };
        Update: {
          name?: string;
          code?: string | null;
          kind?: BranchKind;
          address?: string | null;
          state?: string | null;
          district?: string | null;
          pincode?: string | null;
          phone?: string | null;
          head_member_id?: string | null;
          opened_on?: string | null;
          status?: 'active' | 'closed';
          custom_fields?: Json;
          import_batch_id?: string | null;
          deleted_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'branches_head_member_id_fkey';
            columns: ['head_member_id'];
            isOneToOne: false;
            referencedRelation: 'organization_members';
            referencedColumns: ['id'];
          },
        ];
      };
      places: {
        Row: {
          id: string;
          organization_id: string | null;
          lgd_code: number | null;
          level: PlaceLevel;
          name: string;
          name_hi: string | null;
          parent_id: string | null;
          state_id: string | null;
          district_id: string | null;
          path: string;
          name_norm: string;
          status: 'active' | 'merged' | 'retired';
          merged_into: string | null;
          latitude: number | null;
          longitude: number | null;
          created_at: string;
          created_by: string | null;
          updated_at: string;
          updated_by: string | null;
        };
        Insert: { level: PlaceLevel; name: string; name_hi?: string | null; status?: 'active' | 'merged' | 'retired'; merged_into?: string | null; latitude?: number | null; longitude?: number | null };
        Update: { name?: string; name_hi?: string | null; status?: 'active' | 'merged' | 'retired'; merged_into?: string | null; latitude?: number | null; longitude?: number | null };
        Relationships: [
          { foreignKeyName: 'places_parent_id_fkey'; columns: ['parent_id']; isOneToOne: false; referencedRelation: 'places'; referencedColumns: ['id'] },
        ];
      };
      place_aliases: {
        Row: {
          id: string;
          organization_id: string | null;
          place_id: string;
          alias: string;
          alias_norm: string;
          created_at: string;
          created_by: string | null;
        };
        Insert: { organization_id?: string | null; place_id: string; alias: string };
        Update: { place_id?: string; alias?: string };
        Relationships: [
          { foreignKeyName: 'place_aliases_place_id_fkey'; columns: ['place_id']; isOneToOne: false; referencedRelation: 'places'; referencedColumns: ['id'] },
        ];
      };
      place_suggestions: {
        Row: {
          id: string;
          organization_id: string;
          parent_id: string;
          level: 'district' | 'block' | 'panchayat' | 'village';
          name: string;
          name_hi: string | null;
          note: string | null;
          status: 'pending' | 'approved' | 'merged' | 'rejected';
          resolved_place_id: string | null;
          resolved_by: string | null;
          resolved_at: string | null;
          created_at: string;
          created_by: string | null;
        };
        Insert: { organization_id: string; parent_id: string; level: 'district' | 'block' | 'panchayat' | 'village'; name: string; name_hi?: string | null; note?: string | null; created_by?: string | null };
        Update: { parent_id?: string; level?: 'district' | 'block' | 'panchayat' | 'village'; name?: string; name_hi?: string | null; note?: string | null; created_by?: string | null };
        Relationships: [
          { foreignKeyName: 'place_suggestions_parent_id_fkey'; columns: ['parent_id']; isOneToOne: false; referencedRelation: 'places'; referencedColumns: ['id'] },
        ];
      };
      programs: {
        Row: {
          id: string;
          organization_id: string;
          code: string;
          name: string;
          coordinator_member_id: string | null;
          start_date: string | null;
          end_date: string | null;
          focus_area: string | null;
          sub_focus: string | null;
          objectives: string | null;
          donor_names: string | null;
          grant_ref: string | null;
          status: ProgramStatus;
          milestone_interval: 'monthly' | 'quarterly' | 'half_yearly' | 'annual';
          branch_ids: string[];
          place_ids: string[];
          fc_funded: boolean;
          custom_fields: Json;
          created_at: string;
          created_by: string | null;
          updated_at: string;
          updated_by: string | null;
          deleted_at: string | null;
        };
        Insert: { organization_id: string; code: string; name: string; coordinator_member_id?: string | null; start_date?: string | null; end_date?: string | null; focus_area?: string | null; sub_focus?: string | null; objectives?: string | null; donor_names?: string | null; grant_ref?: string | null; status?: ProgramStatus; milestone_interval?: 'monthly' | 'quarterly' | 'half_yearly' | 'annual'; branch_ids?: string[]; place_ids?: string[]; fc_funded?: boolean; custom_fields?: Json; deleted_at?: string | null };
        Update: { code?: string; name?: string; coordinator_member_id?: string | null; start_date?: string | null; end_date?: string | null; focus_area?: string | null; sub_focus?: string | null; objectives?: string | null; donor_names?: string | null; grant_ref?: string | null; status?: ProgramStatus; milestone_interval?: 'monthly' | 'quarterly' | 'half_yearly' | 'annual'; branch_ids?: string[]; place_ids?: string[]; fc_funded?: boolean; custom_fields?: Json; deleted_at?: string | null };
        Relationships: [
          { foreignKeyName: 'programs_coordinator_member_id_fkey'; columns: ['coordinator_member_id']; isOneToOne: false; referencedRelation: 'organization_members'; referencedColumns: ['id'] },
        ];
      };
      program_members: {
        Row: {
          id: string;
          organization_id: string;
          program_id: string;
          member_id: string;
          role: 'coordinator' | 'staff' | 'volunteer' | 'consultant';
          from_date: string;
          to_date: string | null;
          created_at: string;
          created_by: string | null;
        };
        Insert: { organization_id: string; program_id: string; member_id: string; role?: 'coordinator' | 'staff' | 'volunteer' | 'consultant'; from_date?: string; to_date?: string | null };
        Update: { program_id?: string; member_id?: string; role?: 'coordinator' | 'staff' | 'volunteer' | 'consultant'; from_date?: string; to_date?: string | null };
        Relationships: [
          { foreignKeyName: 'program_members_program_id_fkey'; columns: ['program_id']; isOneToOne: false; referencedRelation: 'programs'; referencedColumns: ['id'] },
          { foreignKeyName: 'program_members_member_id_fkey'; columns: ['member_id']; isOneToOne: false; referencedRelation: 'organization_members'; referencedColumns: ['id'] },
        ];
      };
      beneficiaries: {
        Row: {
          id: string;
          organization_id: string;
          code: string;
          full_name: string;
          name_norm: string;
          sex: 'female' | 'male' | 'other';
          dob: string | null;
          dob_estimated: boolean;
          guardian_name: string | null;
          guardian_relation: string | null;
          phone: string | null;
          place_id: string | null;
          address: string | null;
          primary_program_id: string | null;
          branch_id: string | null;
          photo_file_id: string | null;
          aadhaar_last4: string | null;
          aadhaar_hash: string | null;
          status: 'active' | 'inactive' | 'exited' | 'deceased';
          consent_status: 'given' | 'guardian_given' | 'withdrawn' | 'missing';
          registered_on: string;
          custom_fields: Json;
          import_batch_id: string | null;
          created_at: string;
          created_by: string | null;
          updated_at: string;
          updated_by: string | null;
          deleted_at: string | null;
        };
        Insert: { organization_id: string; code: string; full_name: string; sex: 'female' | 'male' | 'other'; dob?: string | null; dob_estimated?: boolean; guardian_name?: string | null; guardian_relation?: string | null; phone?: string | null; place_id?: string | null; address?: string | null; primary_program_id?: string | null; branch_id?: string | null; photo_file_id?: string | null; aadhaar_last4?: string | null; aadhaar_hash?: string | null; status?: 'active' | 'inactive' | 'exited' | 'deceased'; registered_on?: string; custom_fields?: Json; import_batch_id?: string | null; deleted_at?: string | null };
        Update: { code?: string; full_name?: string; sex?: 'female' | 'male' | 'other'; dob?: string | null; dob_estimated?: boolean; guardian_name?: string | null; guardian_relation?: string | null; phone?: string | null; place_id?: string | null; address?: string | null; primary_program_id?: string | null; branch_id?: string | null; photo_file_id?: string | null; aadhaar_last4?: string | null; aadhaar_hash?: string | null; status?: 'active' | 'inactive' | 'exited' | 'deceased'; registered_on?: string; custom_fields?: Json; import_batch_id?: string | null; deleted_at?: string | null };
        Relationships: [
          { foreignKeyName: 'beneficiaries_place_id_fkey'; columns: ['place_id']; isOneToOne: false; referencedRelation: 'places'; referencedColumns: ['id'] },
          { foreignKeyName: 'beneficiaries_primary_program_id_fkey'; columns: ['primary_program_id']; isOneToOne: false; referencedRelation: 'programs'; referencedColumns: ['id'] },
          { foreignKeyName: 'beneficiaries_branch_id_fkey'; columns: ['branch_id']; isOneToOne: false; referencedRelation: 'branches'; referencedColumns: ['id'] },
          { foreignKeyName: 'beneficiaries_photo_file_id_fkey'; columns: ['photo_file_id']; isOneToOne: false; referencedRelation: 'storage_files'; referencedColumns: ['id'] },
        ];
      };
      enrolments: {
        Row: {
          id: string;
          organization_id: string;
          beneficiary_id: string;
          program_id: string;
          enrolled_on: string;
          exited_on: string | null;
          status: 'active' | 'completed' | 'dropped';
          exit_reason: string | null;
          import_batch_id: string | null;
          created_at: string;
          created_by: string | null;
        };
        Insert: { organization_id: string; beneficiary_id: string; program_id: string; enrolled_on?: string; exited_on?: string | null; status?: 'active' | 'completed' | 'dropped'; exit_reason?: string | null; import_batch_id?: string | null };
        Update: { beneficiary_id?: string; program_id?: string; enrolled_on?: string; exited_on?: string | null; status?: 'active' | 'completed' | 'dropped'; exit_reason?: string | null; import_batch_id?: string | null };
        Relationships: [
          { foreignKeyName: 'enrolments_beneficiary_id_fkey'; columns: ['beneficiary_id']; isOneToOne: false; referencedRelation: 'beneficiaries'; referencedColumns: ['id'] },
          { foreignKeyName: 'enrolments_program_id_fkey'; columns: ['program_id']; isOneToOne: false; referencedRelation: 'programs'; referencedColumns: ['id'] },
        ];
      };
      beneficiary_consents: {
        Row: {
          id: string;
          organization_id: string;
          beneficiary_id: string;
          version: string;
          language: 'en' | 'hi';
          items: Json;
          given_by: 'self' | 'guardian';
          guardian_name: string | null;
          guardian_relation: string | null;
          method: 'signed_form' | 'thumb_impression' | 'verbal_recorded' | 'digital';
          file_id: string | null;
          given_at: string;
          recorded_by: string | null;
          withdrawn_at: string | null;
          withdraw_reason: string | null;
        };
        Insert: { organization_id: string; beneficiary_id: string; version: string; language?: 'en' | 'hi'; items: Json; given_by: 'self' | 'guardian'; guardian_name?: string | null; guardian_relation?: string | null; method: 'signed_form' | 'thumb_impression' | 'verbal_recorded' | 'digital'; file_id?: string | null; given_at?: string; withdrawn_at?: string | null; withdraw_reason?: string | null };
        Update: { beneficiary_id?: string; version?: string; language?: 'en' | 'hi'; items?: Json; given_by?: 'self' | 'guardian'; guardian_name?: string | null; guardian_relation?: string | null; method?: 'signed_form' | 'thumb_impression' | 'verbal_recorded' | 'digital'; file_id?: string | null; given_at?: string; withdrawn_at?: string | null; withdraw_reason?: string | null };
        Relationships: [
          { foreignKeyName: 'beneficiary_consents_beneficiary_id_fkey'; columns: ['beneficiary_id']; isOneToOne: false; referencedRelation: 'beneficiaries'; referencedColumns: ['id'] },
        ];
      };
      beneficiary_locations: {
        Row: {
          id: string;
          organization_id: string;
          beneficiary_id: string;
          place_id: string;
          address: string | null;
          from_date: string;
          to_date: string | null;
          reason: string | null;
          created_at: string;
          created_by: string | null;
        };
        Insert: never;
        Update: never;
        Relationships: [
          { foreignKeyName: 'beneficiary_locations_beneficiary_id_fkey'; columns: ['beneficiary_id']; isOneToOne: false; referencedRelation: 'beneficiaries'; referencedColumns: ['id'] },
          { foreignKeyName: 'beneficiary_locations_place_id_fkey'; columns: ['place_id']; isOneToOne: false; referencedRelation: 'places'; referencedColumns: ['id'] },
        ];
      };
      beneficiary_sections: {
        Row: {
          id: string;
          organization_id: string;
          beneficiary_id: string;
          section: BeneficiarySection;
          data: Json;
          secret_enc: string | null;
          created_at: string;
          created_by: string | null;
          updated_at: string;
          updated_by: string | null;
        };
        Insert: { organization_id: string; beneficiary_id: string; section: BeneficiarySection; data?: Json; secret_enc?: string | null };
        Update: { beneficiary_id?: string; section?: BeneficiarySection; data?: Json; secret_enc?: string | null };
        Relationships: [
          { foreignKeyName: 'beneficiary_sections_beneficiary_id_fkey'; columns: ['beneficiary_id']; isOneToOne: false; referencedRelation: 'beneficiaries'; referencedColumns: ['id'] },
        ];
      };
      services_catalogue: {
        Row: {
          id: string;
          organization_id: string;
          code: string;
          name_en: string;
          name_hi: string | null;
          category: ServiceCategory;
          unit: 'session' | 'visit' | 'item' | 'hour' | 'day' | 'kit';
          description: string | null;
          program_ids: string[];
          active: boolean;
          import_batch_id: string | null;
          created_at: string;
          created_by: string | null;
          updated_at: string;
          updated_by: string | null;
        };
        Insert: { organization_id: string; code: string; name_en: string; name_hi?: string | null; category?: ServiceCategory; unit?: 'session' | 'visit' | 'item' | 'hour' | 'day' | 'kit'; description?: string | null; program_ids?: string[]; active?: boolean; import_batch_id?: string | null };
        Update: { code?: string; name_en?: string; name_hi?: string | null; category?: ServiceCategory; unit?: 'session' | 'visit' | 'item' | 'hour' | 'day' | 'kit'; description?: string | null; program_ids?: string[]; active?: boolean; import_batch_id?: string | null };
        Relationships: [];
      };
      service_providers: {
        Row: {
          id: string;
          organization_id: string;
          name: string;
          kind: 'staff' | 'organisation' | 'individual' | 'government';
          member_id: string | null;
          phone: string | null;
          email: string | null;
          service_ids: string[];
          place_id: string | null;
          active: boolean;
          created_at: string;
          created_by: string | null;
          updated_at: string;
          updated_by: string | null;
        };
        Insert: { organization_id: string; name: string; kind?: 'staff' | 'organisation' | 'individual' | 'government'; member_id?: string | null; phone?: string | null; email?: string | null; service_ids?: string[]; place_id?: string | null; active?: boolean };
        Update: { name?: string; kind?: 'staff' | 'organisation' | 'individual' | 'government'; member_id?: string | null; phone?: string | null; email?: string | null; service_ids?: string[]; place_id?: string | null; active?: boolean };
        Relationships: [
          { foreignKeyName: 'service_providers_member_id_fkey'; columns: ['member_id']; isOneToOne: false; referencedRelation: 'organization_members'; referencedColumns: ['id'] },
          { foreignKeyName: 'service_providers_place_id_fkey'; columns: ['place_id']; isOneToOne: false; referencedRelation: 'places'; referencedColumns: ['id'] },
        ];
      };
      service_sessions: {
        Row: {
          id: string;
          organization_id: string;
          program_id: string;
          service_id: string;
          provider_id: string | null;
          branch_id: string | null;
          place_id: string | null;
          title: string;
          session_date: string;
          start_time: string | null;
          capacity: number | null;
          status: 'planned' | 'held' | 'cancelled';
          batch_id: string | null;
          notes: string | null;
          created_at: string;
          created_by: string | null;
          updated_at: string;
          updated_by: string | null;
          deleted_at: string | null;
        };
        Insert: { batch_id?: string | null; organization_id: string; program_id: string; service_id: string; provider_id?: string | null; branch_id?: string | null; place_id?: string | null; title: string; session_date: string; start_time?: string | null; capacity?: number | null; status?: 'planned' | 'held' | 'cancelled'; notes?: string | null; deleted_at?: string | null };
        Update: { batch_id?: string | null; program_id?: string; service_id?: string; provider_id?: string | null; branch_id?: string | null; place_id?: string | null; title?: string; session_date?: string; start_time?: string | null; capacity?: number | null; status?: 'planned' | 'held' | 'cancelled'; notes?: string | null; deleted_at?: string | null };
        Relationships: [
          { foreignKeyName: 'service_sessions_program_id_fkey'; columns: ['program_id']; isOneToOne: false; referencedRelation: 'programs'; referencedColumns: ['id'] },
          { foreignKeyName: 'service_sessions_service_id_fkey'; columns: ['service_id']; isOneToOne: false; referencedRelation: 'services_catalogue'; referencedColumns: ['id'] },
          { foreignKeyName: 'service_sessions_provider_id_fkey'; columns: ['provider_id']; isOneToOne: false; referencedRelation: 'service_providers'; referencedColumns: ['id'] },
          { foreignKeyName: 'service_sessions_branch_id_fkey'; columns: ['branch_id']; isOneToOne: false; referencedRelation: 'branches'; referencedColumns: ['id'] },
          { foreignKeyName: 'service_sessions_place_id_fkey'; columns: ['place_id']; isOneToOne: false; referencedRelation: 'places'; referencedColumns: ['id'] },
        ];
      };
      service_schedules: {
        Row: {
          id: string;
          organization_id: string;
          beneficiary_id: string;
          program_id: string;
          service_id: string;
          provider_id: string | null;
          session_id: string | null;
          scheduled_on: string;
          status: ServiceStatus;
          availed_on: string | null;
          quantity: number;
          outcome: string | null;
          outcome_rating: 'improved' | 'same' | 'worse' | 'not_assessed' | null;
          cancel_reason: string | null;
          rescheduled_from_id: string | null;
          rescheduled_to_id: string | null;
          notes: string | null;
          import_batch_id: string | null;
          created_at: string;
          created_by: string | null;
          updated_at: string;
          updated_by: string | null;
        };
        Insert: { organization_id: string; beneficiary_id: string; program_id: string; service_id: string; provider_id?: string | null; session_id?: string | null; scheduled_on: string; status?: ServiceStatus; availed_on?: string | null; quantity?: number; outcome?: string | null; outcome_rating?: 'improved' | 'same' | 'worse' | 'not_assessed' | null; cancel_reason?: string | null; notes?: string | null; import_batch_id?: string | null };
        Update: { beneficiary_id?: string; program_id?: string; service_id?: string; provider_id?: string | null; session_id?: string | null; scheduled_on?: string; status?: ServiceStatus; availed_on?: string | null; quantity?: number; outcome?: string | null; outcome_rating?: 'improved' | 'same' | 'worse' | 'not_assessed' | null; cancel_reason?: string | null; notes?: string | null; import_batch_id?: string | null };
        Relationships: [
          { foreignKeyName: 'service_schedules_beneficiary_id_fkey'; columns: ['beneficiary_id']; isOneToOne: false; referencedRelation: 'beneficiaries'; referencedColumns: ['id'] },
          { foreignKeyName: 'service_schedules_program_id_fkey'; columns: ['program_id']; isOneToOne: false; referencedRelation: 'programs'; referencedColumns: ['id'] },
          { foreignKeyName: 'service_schedules_service_id_fkey'; columns: ['service_id']; isOneToOne: false; referencedRelation: 'services_catalogue'; referencedColumns: ['id'] },
          { foreignKeyName: 'service_schedules_provider_id_fkey'; columns: ['provider_id']; isOneToOne: false; referencedRelation: 'service_providers'; referencedColumns: ['id'] },
          { foreignKeyName: 'service_schedules_session_id_fkey'; columns: ['session_id']; isOneToOne: false; referencedRelation: 'service_sessions'; referencedColumns: ['id'] },
        ];
      };
      session_attendance: {
        Row: {
          id: string;
          organization_id: string;
          session_id: string;
          beneficiary_id: string;
          status: 'present' | 'absent' | 'excused';
          marked_by: string | null;
          marked_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [
          { foreignKeyName: 'session_attendance_session_id_fkey'; columns: ['session_id']; isOneToOne: false; referencedRelation: 'service_sessions'; referencedColumns: ['id'] },
          { foreignKeyName: 'session_attendance_beneficiary_id_fkey'; columns: ['beneficiary_id']; isOneToOne: false; referencedRelation: 'beneficiaries'; referencedColumns: ['id'] },
        ];
      };
      activities: {
        Row: {
          id: string;
          organization_id: string;
          name: string;
          program_id: string;
          branch_id: string | null;
          provider_id: string | null;
          department_key: string | null;
          activity_type: string;
          start_date: string;
          end_date: string | null;
          place_id: string | null;
          donor_ref: string | null;
          description: string | null;
          status: 'planned' | 'done' | 'cancelled';
          male_count: number | null;
          female_count: number | null;
          other_count: number | null;
          document_ids: string[];
          custom_fields: Json;
          import_batch_id: string | null;
          created_at: string;
          created_by: string | null;
          updated_at: string;
          updated_by: string | null;
          deleted_at: string | null;
        };
        Insert: { organization_id: string; name: string; program_id: string; branch_id?: string | null; provider_id?: string | null; department_key?: string | null; activity_type?: string; start_date: string; end_date?: string | null; place_id?: string | null; donor_ref?: string | null; description?: string | null; status?: 'planned' | 'done' | 'cancelled'; male_count?: number | null; female_count?: number | null; other_count?: number | null; document_ids?: string[]; custom_fields?: Json; import_batch_id?: string | null; deleted_at?: string | null };
        Update: { name?: string; program_id?: string; branch_id?: string | null; provider_id?: string | null; department_key?: string | null; activity_type?: string; start_date?: string; end_date?: string | null; place_id?: string | null; donor_ref?: string | null; description?: string | null; status?: 'planned' | 'done' | 'cancelled'; male_count?: number | null; female_count?: number | null; other_count?: number | null; document_ids?: string[]; custom_fields?: Json; import_batch_id?: string | null; deleted_at?: string | null };
        Relationships: [
          { foreignKeyName: 'activities_program_id_fkey'; columns: ['program_id']; isOneToOne: false; referencedRelation: 'programs'; referencedColumns: ['id'] },
          { foreignKeyName: 'activities_branch_id_fkey'; columns: ['branch_id']; isOneToOne: false; referencedRelation: 'branches'; referencedColumns: ['id'] },
          { foreignKeyName: 'activities_provider_id_fkey'; columns: ['provider_id']; isOneToOne: false; referencedRelation: 'service_providers'; referencedColumns: ['id'] },
          { foreignKeyName: 'activities_place_id_fkey'; columns: ['place_id']; isOneToOne: false; referencedRelation: 'places'; referencedColumns: ['id'] },
        ];
      };
      activity_participants: {
        Row: {
          id: string;
          organization_id: string;
          activity_id: string;
          beneficiary_id: string;
          attended: boolean;
          created_at: string;
          created_by: string | null;
        };
        Insert: { organization_id: string; activity_id: string; beneficiary_id: string; attended?: boolean };
        Update: { activity_id?: string; beneficiary_id?: string; attended?: boolean };
        Relationships: [
          { foreignKeyName: 'activity_participants_activity_id_fkey'; columns: ['activity_id']; isOneToOne: false; referencedRelation: 'activities'; referencedColumns: ['id'] },
          { foreignKeyName: 'activity_participants_beneficiary_id_fkey'; columns: ['beneficiary_id']; isOneToOne: false; referencedRelation: 'beneficiaries'; referencedColumns: ['id'] },
        ];
      };
      activity_types: {
        Row: {
          id: string;
          organization_id: string;
          key: string;
          name_en: string;
          name_hi: string | null;
          color: string;
          active: boolean;
          sort_order: number;
          created_at: string;
          created_by: string | null;
          updated_at: string;
          updated_by: string | null;
        };
        Insert: { organization_id: string; key: string; name_en: string; name_hi?: string | null; color?: string; active?: boolean; sort_order?: number };
        Update: { key?: string; name_en?: string; name_hi?: string | null; color?: string; active?: boolean; sort_order?: number };
        Relationships: [];
      };
      problem_themes: {
        Row: {
          id: string;
          organization_id: string;
          key: string;
          name_en: string;
          name_hi: string | null;
          color: string;
          active: boolean;
          sort_order: number;
          created_at: string;
          created_by: string | null;
          updated_at: string;
          updated_by: string | null;
        };
        Insert: { organization_id: string; key: string; name_en: string; name_hi?: string | null; color?: string; active?: boolean; sort_order?: number };
        Update: { key?: string; name_en?: string; name_hi?: string | null; color?: string; active?: boolean; sort_order?: number };
        Relationships: [];
      };
      field_reports: {
        Row: {
          id: string;
          organization_id: string;
          client_key: string;
          program_id: string;
          place_id: string;
          activity_type: string;
          activity_id: string | null;
          report_date: string;
          theme_keys: string[];
          what_happened: string;
          problem_seen: string | null;
          who_affected: string | null;
          result: string | null;
          language: 'en' | 'hi';
          ai_status: AiReportStatus;
          ai_report: Json | null;
          accepted_report: Json | null;
          reviewed_by: string | null;
          reviewed_at: string | null;
          uploaded_by: string;
          created_at: string;
          updated_at: string;
          updated_by: string | null;
          deleted_at: string | null;
        };
        Insert: { organization_id: string; client_key: string; program_id: string; place_id: string; activity_type: string; activity_id?: string | null; report_date: string; theme_keys: string[]; what_happened: string; problem_seen?: string | null; who_affected?: string | null; result?: string | null; language?: 'en' | 'hi'; deleted_at?: string | null };
        Update: { ai_status?: AiReportStatus; ai_report?: Json | null; client_key?: string; program_id?: string; place_id?: string; activity_type?: string; activity_id?: string | null; report_date?: string; theme_keys?: string[]; what_happened?: string; problem_seen?: string | null; who_affected?: string | null; result?: string | null; language?: 'en' | 'hi'; deleted_at?: string | null };
        Relationships: [
          { foreignKeyName: 'field_reports_program_id_fkey'; columns: ['program_id']; isOneToOne: false; referencedRelation: 'programs'; referencedColumns: ['id'] },
          { foreignKeyName: 'field_reports_place_id_fkey'; columns: ['place_id']; isOneToOne: false; referencedRelation: 'places'; referencedColumns: ['id'] },
          { foreignKeyName: 'field_reports_activity_id_fkey'; columns: ['activity_id']; isOneToOne: false; referencedRelation: 'activities'; referencedColumns: ['id'] },
        ];
      };
      photos: {
        Row: {
          id: string;
          organization_id: string;
          report_id: string;
          client_key: string;
          file_id: string;
          thumb_file_id: string;
          consent: PhotoConsent;
          consent_source: 'staff' | 'beneficiary';
          children_present: boolean;
          beneficiary_id: string | null;
          caption: string | null;
          taken_at: string | null;
          latitude: number | null;
          longitude: number | null;
          width: number | null;
          height: number | null;
          ai_description: string | null;
          ai_tags: string[];
          status: 'active' | 'archived';
          uploaded_by: string;
          created_at: string;
          updated_at: string;
          updated_by: string | null;
        };
        Insert: { organization_id: string; report_id: string; client_key: string; file_id: string; thumb_file_id: string; consent?: PhotoConsent; children_present?: boolean; beneficiary_id?: string | null; caption?: string | null; taken_at?: string | null; latitude?: number | null; longitude?: number | null; width?: number | null; height?: number | null; status?: 'active' | 'archived' };
        Update: { ai_description?: string | null; ai_tags?: string[]; report_id?: string; client_key?: string; file_id?: string; thumb_file_id?: string; consent?: PhotoConsent; children_present?: boolean; beneficiary_id?: string | null; caption?: string | null; taken_at?: string | null; latitude?: number | null; longitude?: number | null; width?: number | null; height?: number | null; status?: 'active' | 'archived' };
        Relationships: [
          { foreignKeyName: 'photos_report_id_fkey'; columns: ['report_id']; isOneToOne: false; referencedRelation: 'field_reports'; referencedColumns: ['id'] },
          { foreignKeyName: 'photos_file_id_fkey'; columns: ['file_id']; isOneToOne: false; referencedRelation: 'storage_files'; referencedColumns: ['id'] },
          { foreignKeyName: 'photos_thumb_file_id_fkey'; columns: ['thumb_file_id']; isOneToOne: false; referencedRelation: 'storage_files'; referencedColumns: ['id'] },
          { foreignKeyName: 'photos_beneficiary_id_fkey'; columns: ['beneficiary_id']; isOneToOne: false; referencedRelation: 'beneficiaries'; referencedColumns: ['id'] },
        ];
      };
      photo_links: {
        Row: {
          id: string;
          organization_id: string;
          photo_id: string;
          kind: 'activity' | 'story' | 'post' | 'calendar_item' | 'report';
          ref_id: string;
          live: boolean;
          created_at: string;
          created_by: string | null;
        };
        Insert: { organization_id: string; photo_id: string; kind: 'activity' | 'story' | 'post' | 'calendar_item' | 'report'; ref_id: string };
        Update: { photo_id?: string; kind?: 'activity' | 'story' | 'post' | 'calendar_item' | 'report'; ref_id?: string };
        Relationships: [
          { foreignKeyName: 'photo_links_photo_id_fkey'; columns: ['photo_id']; isOneToOne: false; referencedRelation: 'photos'; referencedColumns: ['id'] },
        ];
      };
      batches: {
        Row: {
          id: string;
          organization_id: string;
          program_id: string;
          code: string;
          name: string;
          branch_id: string | null;
          place_id: string | null;
          facilitator_member_id: string | null;
          start_date: string;
          end_date: string | null;
          capacity: number | null;
          schedule_note: string | null;
          min_attendance_pct: number;
          status: 'planned' | 'running' | 'completed' | 'cancelled';
          created_at: string;
          created_by: string | null;
          updated_at: string;
          updated_by: string | null;
          deleted_at: string | null;
        };
        Insert: { organization_id: string; program_id: string; code: string; name: string; branch_id?: string | null; place_id?: string | null; facilitator_member_id?: string | null; start_date: string; end_date?: string | null; capacity?: number | null; schedule_note?: string | null; min_attendance_pct?: number; status?: 'planned' | 'running' | 'completed' | 'cancelled'; deleted_at?: string | null };
        Update: { program_id?: string; code?: string; name?: string; branch_id?: string | null; place_id?: string | null; facilitator_member_id?: string | null; start_date?: string; end_date?: string | null; capacity?: number | null; schedule_note?: string | null; min_attendance_pct?: number; status?: 'planned' | 'running' | 'completed' | 'cancelled'; deleted_at?: string | null };
        Relationships: [
          { foreignKeyName: 'batches_program_id_fkey'; columns: ['program_id']; isOneToOne: false; referencedRelation: 'programs'; referencedColumns: ['id'] },
          { foreignKeyName: 'batches_branch_id_fkey'; columns: ['branch_id']; isOneToOne: false; referencedRelation: 'branches'; referencedColumns: ['id'] },
          { foreignKeyName: 'batches_place_id_fkey'; columns: ['place_id']; isOneToOne: false; referencedRelation: 'places'; referencedColumns: ['id'] },
          { foreignKeyName: 'batches_facilitator_member_id_fkey'; columns: ['facilitator_member_id']; isOneToOne: false; referencedRelation: 'organization_members'; referencedColumns: ['id'] },
        ];
      };
      batch_members: {
        Row: {
          id: string;
          organization_id: string;
          batch_id: string;
          beneficiary_id: string;
          joined_on: string;
          left_on: string | null;
          status: 'enrolled' | 'completed' | 'dropped';
          outcome_note: string | null;
          created_at: string;
          created_by: string | null;
        };
        Insert: { organization_id: string; batch_id: string; beneficiary_id: string; joined_on?: string; left_on?: string | null; status?: 'enrolled' | 'completed' | 'dropped'; outcome_note?: string | null };
        Update: { batch_id?: string; beneficiary_id?: string; joined_on?: string; left_on?: string | null; status?: 'enrolled' | 'completed' | 'dropped'; outcome_note?: string | null };
        Relationships: [
          { foreignKeyName: 'batch_members_batch_id_fkey'; columns: ['batch_id']; isOneToOne: false; referencedRelation: 'batches'; referencedColumns: ['id'] },
          { foreignKeyName: 'batch_members_beneficiary_id_fkey'; columns: ['beneficiary_id']; isOneToOne: false; referencedRelation: 'beneficiaries'; referencedColumns: ['id'] },
        ];
      };
      assessment_tools: {
        Row: {
          id: string;
          organization_id: string;
          program_id: string | null;
          name: string;
          description: string | null;
          questions: Json;
          max_score: number;
          higher_is_better: boolean;
          version: number;
          active: boolean;
          created_at: string;
          created_by: string | null;
          updated_at: string;
          updated_by: string | null;
        };
        Insert: { organization_id: string; program_id?: string | null; name: string; description?: string | null; questions?: Json; max_score?: number; higher_is_better?: boolean; version?: number; active?: boolean };
        Update: { program_id?: string | null; name?: string; description?: string | null; questions?: Json; max_score?: number; higher_is_better?: boolean; version?: number; active?: boolean };
        Relationships: [
          { foreignKeyName: 'assessment_tools_program_id_fkey'; columns: ['program_id']; isOneToOne: false; referencedRelation: 'programs'; referencedColumns: ['id'] },
        ];
      };
      assessments: {
        Row: {
          id: string;
          organization_id: string;
          tool_id: string;
          tool_version: number;
          beneficiary_id: string;
          program_id: string | null;
          stage: 'baseline' | 'midline' | 'endline' | 'follow_up';
          assessed_on: string;
          answers: Json;
          score: number;
          score_pct: number;
          notes: string | null;
          assessed_by: string | null;
          created_at: string;
          updated_at: string;
          updated_by: string | null;
        };
        Insert: { organization_id: string; tool_id: string; tool_version: number; beneficiary_id: string; program_id?: string | null; stage: 'baseline' | 'midline' | 'endline' | 'follow_up'; assessed_on: string; answers: Json; score: number; score_pct: number; notes?: string | null; assessed_by?: string | null };
        Update: { tool_id?: string; tool_version?: number; beneficiary_id?: string; program_id?: string | null; stage?: 'baseline' | 'midline' | 'endline' | 'follow_up'; assessed_on?: string; answers?: Json; score?: number; score_pct?: number; notes?: string | null; assessed_by?: string | null };
        Relationships: [
          { foreignKeyName: 'assessments_tool_id_fkey'; columns: ['tool_id']; isOneToOne: false; referencedRelation: 'assessment_tools'; referencedColumns: ['id'] },
          { foreignKeyName: 'assessments_beneficiary_id_fkey'; columns: ['beneficiary_id']; isOneToOne: false; referencedRelation: 'beneficiaries'; referencedColumns: ['id'] },
          { foreignKeyName: 'assessments_program_id_fkey'; columns: ['program_id']; isOneToOne: false; referencedRelation: 'programs'; referencedColumns: ['id'] },
        ];
      };
      indicators: {
        Row: {
          id: string;
          organization_id: string;
          program_id: string;
          code: string;
          name: string;
          level: 'output' | 'outcome' | 'impact';
          unit: 'number' | 'percent' | 'currency';
          direction: 'increase' | 'decrease';
          baseline: number;
          target: number;
          target_date: string | null;
          frequency: 'monthly' | 'quarterly' | 'half_yearly' | 'annual';
          source: IndicatorSource;
          source_config: Json;
          disaggregate_by_sex: boolean;
          means_of_verification: string | null;
          active: boolean;
          sort_order: number;
          created_at: string;
          created_by: string | null;
          updated_at: string;
          updated_by: string | null;
        };
        Insert: { organization_id: string; program_id: string; code: string; name: string; level?: 'output' | 'outcome' | 'impact'; unit?: 'number' | 'percent' | 'currency'; direction?: 'increase' | 'decrease'; baseline?: number; target: number; target_date?: string | null; frequency?: 'monthly' | 'quarterly' | 'half_yearly' | 'annual'; source?: IndicatorSource; source_config?: Json; disaggregate_by_sex?: boolean; means_of_verification?: string | null; active?: boolean; sort_order?: number };
        Update: { program_id?: string; code?: string; name?: string; level?: 'output' | 'outcome' | 'impact'; unit?: 'number' | 'percent' | 'currency'; direction?: 'increase' | 'decrease'; baseline?: number; target?: number; target_date?: string | null; frequency?: 'monthly' | 'quarterly' | 'half_yearly' | 'annual'; source?: IndicatorSource; source_config?: Json; disaggregate_by_sex?: boolean; means_of_verification?: string | null; active?: boolean; sort_order?: number };
        Relationships: [
          { foreignKeyName: 'indicators_program_id_fkey'; columns: ['program_id']; isOneToOne: false; referencedRelation: 'programs'; referencedColumns: ['id'] },
        ];
      };
      indicator_values: {
        Row: {
          id: string;
          organization_id: string;
          indicator_id: string;
          period_key: string;
          period_start: string;
          period_end: string;
          value: number;
          value_female: number | null;
          value_male: number | null;
          origin: 'manual' | 'computed';
          note: string | null;
          entered_by: string | null;
          created_at: string;
          updated_at: string;
          updated_by: string | null;
        };
        Insert: { organization_id: string; indicator_id: string; period_key: string; period_start: string; period_end: string; value: number; value_female?: number | null; value_male?: number | null; origin?: 'manual' | 'computed'; note?: string | null; entered_by?: string | null };
        Update: { indicator_id?: string; period_key?: string; period_start?: string; period_end?: string; value?: number; value_female?: number | null; value_male?: number | null; origin?: 'manual' | 'computed'; note?: string | null; entered_by?: string | null };
        Relationships: [
          { foreignKeyName: 'indicator_values_indicator_id_fkey'; columns: ['indicator_id']; isOneToOne: false; referencedRelation: 'indicators'; referencedColumns: ['id'] },
        ];
      };
      milestones: {
        Row: {
          id: string;
          organization_id: string;
          program_id: string;
          title: string;
          description: string | null;
          due_date: string;
          owner_member_id: string | null;
          indicator_id: string | null;
          status: 'planned' | 'in_progress' | 'achieved' | 'delayed' | 'dropped';
          achieved_on: string | null;
          progress_note: string | null;
          created_at: string;
          created_by: string | null;
          updated_at: string;
          updated_by: string | null;
        };
        Insert: { organization_id: string; program_id: string; title: string; description?: string | null; due_date: string; owner_member_id?: string | null; indicator_id?: string | null; status?: 'planned' | 'in_progress' | 'achieved' | 'delayed' | 'dropped'; achieved_on?: string | null; progress_note?: string | null };
        Update: { program_id?: string; title?: string; description?: string | null; due_date?: string; owner_member_id?: string | null; indicator_id?: string | null; status?: 'planned' | 'in_progress' | 'achieved' | 'delayed' | 'dropped'; achieved_on?: string | null; progress_note?: string | null };
        Relationships: [
          { foreignKeyName: 'milestones_program_id_fkey'; columns: ['program_id']; isOneToOne: false; referencedRelation: 'programs'; referencedColumns: ['id'] },
          { foreignKeyName: 'milestones_indicator_id_fkey'; columns: ['indicator_id']; isOneToOne: false; referencedRelation: 'indicators'; referencedColumns: ['id'] },
          { foreignKeyName: 'milestones_owner_member_id_fkey'; columns: ['owner_member_id']; isOneToOne: false; referencedRelation: 'organization_members'; referencedColumns: ['id'] },
        ];
      };
      external_programs: {
        Row: {
          id: string;
          organization_id: string;
          name: string;
          kind: 'government_scheme' | 'csr' | 'ngo' | 'hospital' | 'other';
          department: string | null;
          benefit: string | null;
          eligibility: string | null;
          documents_needed: string | null;
          url: string | null;
          contact: string | null;
          active: boolean;
          created_at: string;
          created_by: string | null;
          updated_at: string;
          updated_by: string | null;
        };
        Insert: { organization_id: string; name: string; kind?: 'government_scheme' | 'csr' | 'ngo' | 'hospital' | 'other'; department?: string | null; benefit?: string | null; eligibility?: string | null; documents_needed?: string | null; url?: string | null; contact?: string | null; active?: boolean };
        Update: { name?: string; kind?: 'government_scheme' | 'csr' | 'ngo' | 'hospital' | 'other'; department?: string | null; benefit?: string | null; eligibility?: string | null; documents_needed?: string | null; url?: string | null; contact?: string | null; active?: boolean };
        Relationships: [];
      };
      referrals: {
        Row: {
          id: string;
          organization_id: string;
          beneficiary_id: string;
          external_program_id: string;
          program_id: string | null;
          referred_on: string;
          status: ReferralStatus;
          application_ref: string | null;
          benefit_value: number | null;
          follow_up_on: string | null;
          outcome_on: string | null;
          notes: string | null;
          created_at: string;
          created_by: string | null;
          updated_at: string;
          updated_by: string | null;
        };
        Insert: { organization_id: string; beneficiary_id: string; external_program_id: string; program_id?: string | null; referred_on?: string; status?: ReferralStatus; application_ref?: string | null; benefit_value?: number | null; follow_up_on?: string | null; outcome_on?: string | null; notes?: string | null };
        Update: { beneficiary_id?: string; external_program_id?: string; program_id?: string | null; referred_on?: string; status?: ReferralStatus; application_ref?: string | null; benefit_value?: number | null; follow_up_on?: string | null; outcome_on?: string | null; notes?: string | null };
        Relationships: [
          { foreignKeyName: 'referrals_beneficiary_id_fkey'; columns: ['beneficiary_id']; isOneToOne: false; referencedRelation: 'beneficiaries'; referencedColumns: ['id'] },
          { foreignKeyName: 'referrals_external_program_id_fkey'; columns: ['external_program_id']; isOneToOne: false; referencedRelation: 'external_programs'; referencedColumns: ['id'] },
          { foreignKeyName: 'referrals_program_id_fkey'; columns: ['program_id']; isOneToOne: false; referencedRelation: 'programs'; referencedColumns: ['id'] },
        ];
      };
      beneficiary_notes: {
        Row: {
          id: string;
          organization_id: string;
          beneficiary_id: string;
          kind: 'note' | 'home_visit' | 'call' | 'follow_up' | 'incident';
          body: string;
          follow_up_on: string | null;
          follow_up_done: boolean;
          confidential: boolean;
          created_at: string;
          created_by: string;
          updated_at: string;
          updated_by: string | null;
        };
        Insert: { organization_id: string; beneficiary_id: string; kind?: 'note' | 'home_visit' | 'call' | 'follow_up' | 'incident'; body: string; follow_up_on?: string | null; follow_up_done?: boolean; confidential?: boolean };
        Update: { beneficiary_id?: string; kind?: 'note' | 'home_visit' | 'call' | 'follow_up' | 'incident'; body?: string; follow_up_on?: string | null; follow_up_done?: boolean; confidential?: boolean };
        Relationships: [
          { foreignKeyName: 'beneficiary_notes_beneficiary_id_fkey'; columns: ['beneficiary_id']; isOneToOne: false; referencedRelation: 'beneficiaries'; referencedColumns: ['id'] },
        ];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      create_organization: {
        Args: {
          p_name: string;
          p_slug: string;
          p_legal_form: string;
          p_state: string;
          p_district?: string | null;
          p_pan?: string | null;
          p_fcra?: boolean;
          p_locale?: string;
        };
        Returns: string;
      };
      accept_invitation: { Args: { p_token_hash: string }; Returns: string };
      get_invitation: {
        Args: { p_token_hash: string };
        Returns: {
          organization_name: string;
          email: string;
          expires_at: string;
          state: 'open' | 'accepted' | 'expired' | 'revoked';
          locale: 'en' | 'hi';
        }[];
      };
      slug_available: { Args: { p_slug: string }; Returns: boolean };
      is_member: { Args: { org: string }; Returns: boolean };
      member_role: { Args: { org: string }; Returns: string | null };
      is_platform_staff: { Args: Record<string, never>; Returns: boolean };
      current_user_orgs: { Args: Record<string, never>; Returns: string[] };
      shares_org_with: { Args: { other: string }; Returns: boolean };
      has_permission: { Args: { org: string; perm: string }; Returns: boolean };
      my_permissions: { Args: { org: string }; Returns: string[] };
      in_scope: { Args: { org: string; p_program?: string | null; p_branch?: string | null }; Returns: boolean };
      set_member_roles: { Args: { p_member: string; p_roles: string[] }; Returns: undefined };
      set_member_scopes: {
        Args: { p_member: string; p_programs: string[] | null; p_branches: string[] | null };
        Returns: undefined;
      };
      set_member_status: { Args: { p_member: string; p_status: 'active' | 'deactivated' }; Returns: undefined };
      record_audit: {
        Args: {
          p_org: string;
          p_action: string;
          p_table?: string | null;
          p_row?: string | null;
          p_note?: string | null;
          p_after?: Json | null;
        };
        Returns: undefined;
      };
      log_reveal: {
        Args: { p_org: string; p_permission: string; p_table: string; p_row: string; p_field: string };
        Returns: boolean;
      };
      revoke_user_sessions: { Args: { uid: string }; Returns: undefined };
      lookup_list: {
        Args: { p_org: string; p_list: string; p_include_inactive?: boolean };
        Returns: {
          id: string;
          value_key: string;
          label_en: string;
          label_hi: string | null;
          color: string | null;
          sort_order: number;
          active: boolean;
          is_default: boolean;
          overridden: boolean;
        }[];
      };
      next_number: {
        Args: { p_org: string; p_series: string; p_period?: string; p_prefix?: string; p_pad?: number };
        Returns: string;
      };
      filter_facets: {
        Args: { p_org: string; p_entity: string; p_field: string; p_limit?: number };
        Returns: { value: string; n: number }[];
      };
      match_places: {
        Args: { p_org: string; p_q: string; p_parent?: string | null; p_level?: string | null; p_limit?: number };
        Returns: { id: string; name: string; name_hi: string | null; level: PlaceLevel; path: string; score: number; via_alias: boolean }[];
      };
      normalize_place_name: { Args: { p: string }; Returns: string };
      resolve_place_suggestion: {
        Args: { p_suggestion: string; p_decision: 'approve' | 'merge' | 'reject'; p_merge_into?: string | null };
        Returns: string | null;
      };
      find_beneficiary_duplicates: {
        Args: { p_org: string; p_name: string; p_dob: string | null; p_phone: string | null; p_aadhaar_hash?: string | null; p_exclude?: string | null };
        Returns: {
          id: string;
          code: string;
          full_name: string | null;
          place_path: string | null;
          reason: 'aadhaar' | 'phone_name' | 'name_dob';
          score: number;
          visible: boolean;
        }[];
      };
      change_beneficiary_location: {
        Args: { p_beneficiary: string; p_place: string; p_address: string | null; p_from: string; p_reason: string | null };
        Returns: undefined;
      };
      reveal_beneficiary_secret: { Args: { p_beneficiary: string }; Returns: string | null };
      reschedule_service: { Args: { p_schedule: string; p_new_date: string; p_reason?: string | null }; Returns: string };
      mark_attendance: { Args: { p_session: string; p_beneficiary: string; p_status: 'present' | 'absent' | 'excused' }; Returns: undefined };
      program_reach: {
        Args: { p_org: string; p_program: string | null; p_from: string; p_to: string };
        Returns: { sex: string; age_band: string; caste_category: string; disability: boolean; n: number }[];
      };
      section_is_sensitive: { Args: { p_section: string }; Returns: boolean };
      review_field_report: { Args: { p_report: string; p_decision: 'accept' | 'reject'; p_report_json?: Json | null }; Returns: undefined };
      photo_is_protected: { Args: { p_photo: string }; Returns: boolean };
      media_tree: {
        Args: { p_org: string };
        Returns: { program_id: string; district_id: string | null; panchayat_id: string | null; village_id: string | null; photos: number }[];
      };
      batch_attendance: { Args: { p_batch: string }; Returns: { beneficiary_id: string; sessions: number; present: number; pct: number }[] };
      assessment_change: {
        Args: { p_org: string; p_tool: string; p_program?: string | null };
        Returns: { beneficiary_id: string; baseline: number; latest: number; change: number }[];
      };
      global_search: {
        Args: { p_org: string; p_q: string; p_limit?: number };
        Returns: { kind: string; id: string; title: string; subtitle: string | null; href: string; score: number }[];
      };
      has_support_grant: { Args: { org: string }; Returns: boolean };
      is_staff_verified: { Args: Record<string, never>; Returns: boolean };
      org_plan: { Args: { org: string }; Returns: string | null };
      plan_allows: { Args: { org: string; p_module: string }; Returns: boolean };
      org_limit: { Args: { org: string; p_key: string }; Returns: number | null };
      is_read_only: { Args: { org: string }; Returns: boolean };
      staff_seats_used: { Args: { org: string }; Returns: number };
      grant_support_access: { Args: { p_org: string; p_hours: number; p_reason: string }; Returns: string };
      revoke_support_access: { Args: { p_grant: string }; Returns: undefined };
      submit_invoice_payment: {
        Args: { p_invoice: string; p_amount_paise: number; p_method: string; p_utr: string; p_paid_on: string };
        Returns: string;
      };
      next_platform_number: {
        Args: { p_key: string; p_period: string; p_prefix: string; p_pad?: number };
        Returns: string;
      };
      ai_consume: { Args: { p_org: string; p_units: number; p_allowance: number }; Returns: boolean };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};

export type LimitKey = 'staff_seats' | 'beneficiaries' | 'storage_gb' | 'ai_units' | 'custom_fields';
export type SubscriptionStatus = 'trialing' | 'active' | 'past_due' | 'read_only' | 'cancelled';
export type InvoiceStatus = 'draft' | 'issued' | 'paid' | 'void';
export type InvoiceLineKind =
  'plan' | 'extra_seats' | 'proration' | 'ai_pack' | 'donation_fee' | 'storage_pack' | 'manual' | 'credit';
export type UsageKind = 'proration' | 'ai_pack' | 'donation_fee' | 'storage_pack' | 'manual';
export type CustomFieldType =
  'text' | 'number' | 'date' | 'select' | 'multiselect' | 'boolean' | 'phone' | 'email' | 'file';
export type ImportStatus = 'uploaded' | 'validated' | 'committing' | 'committed' | 'failed' | 'undone';

export type AuthEvent =
  | 'sign_up'
  | 'sign_in'
  | 'sign_in_failed'
  | 'sign_out'
  | 'password_changed'
  | 'password_reset_requested'
  | 'mfa_enrolled'
  | 'mfa_verified'
  | 'org_created'
  | 'org_switched'
  | 'invite_accepted'
  | 'username_login'
  | 'console_sign_in';
export type BaseRole = Database['public']['Tables']['organization_members']['Row']['base_role'];
export type Organization = Database['public']['Tables']['organizations']['Row'];
export type Profile = Database['public']['Tables']['profiles']['Row'];
export type Role = Database['public']['Tables']['roles']['Row'];
export type Position = Database['public']['Tables']['positions']['Row'];
export type AuditEventRow = Database['public']['Tables']['audit_events']['Row'];

export type BranchKind = 'head_office' | 'branch' | 'field_office' | 'project_office';
export type Branch = Database['public']['Tables']['branches']['Row'];
export type PlaceLevel = 'state' | 'district' | 'block' | 'panchayat' | 'village';
export type ProgramStatus = 'draft' | 'active' | 'on_hold' | 'completed' | 'closed';
export type BeneficiarySection =
  | 'education'
  | 'demographics'
  | 'disability'
  | 'employment'
  | 'social_benefits'
  | 'medical'
  | 'bank'
  | 'skills'
  | 'needs'
  | 'placement';
export type ServiceCategory =
  | 'health'
  | 'education'
  | 'livelihood'
  | 'nutrition'
  | 'legal'
  | 'counselling'
  | 'therapy'
  | 'assistive_device'
  | 'documentation'
  | 'other';
export type ServiceStatus = 'scheduled' | 'availed' | 'cancelled' | 'rescheduled';
export type PhotoConsent = 'yes' | 'no' | 'not_asked';
export type AiReportStatus = 'pending' | 'ready' | 'accepted' | 'rejected' | 'failed' | 'skipped';
export type IndicatorSource =
  | 'manual'
  | 'beneficiaries_enrolled'
  | 'services_availed'
  | 'people_served'
  | 'activities_held'
  | 'activity_participants'
  | 'assessment_avg'
  | 'assessment_improved_pct'
  | 'referrals_received'
  | 'batch_completed';
export type ReferralStatus = 'referred' | 'applied' | 'approved' | 'received' | 'rejected' | 'closed';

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
      assessment_answers: {
        Row: {
          assessment_id: string
          created_at: string
          created_by: string | null
          organization_id: string
          question_id: string
          updated_at: string
          updated_by: string | null
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          assessment_id: string
          created_at?: string
          created_by?: string | null
          organization_id: string
          question_id: string
          updated_at?: string
          updated_by?: string | null
          value: NonNullable<Json>
        }
        Update: {
          assessment_id?: string
          created_at?: string
          created_by?: string | null
          organization_id?: string
          question_id?: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "assessment_answers_organization_id_assessment_id_fkey"
            columns: ["organization_id", "assessment_id"]
            isOneToOne: false
            referencedRelation: "assessments"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "assessment_answers_organization_id_question_id_fkey"
            columns: ["organization_id", "question_id"]
            isOneToOne: false
            referencedRelation: "assessment_questions"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      assessment_questions: {
        Row: {
          active: boolean
          created_at: string
          created_by: string | null
          id: string
          kind: string
          label: string
          label_hi: string | null
          list_id: string | null
          organization_id: string
          required: boolean
          sort: number
          template_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          kind: string
          label: string
          label_hi?: string | null
          list_id?: string | null
          organization_id: string
          required?: boolean
          sort?: number
          template_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          label?: string
          label_hi?: string | null
          list_id?: string | null
          organization_id?: string
          required?: boolean
          sort?: number
          template_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "assessment_questions_organization_id_list_id_fkey"
            columns: ["organization_id", "list_id"]
            isOneToOne: false
            referencedRelation: "lookup_lists"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "assessment_questions_organization_id_template_id_fkey"
            columns: ["organization_id", "template_id"]
            isOneToOne: false
            referencedRelation: "assessment_templates"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      assessment_templates: {
        Row: {
          active: boolean
          applies_to: string
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          name: string
          organization_id: string
          updated_at: string
          updated_by: string | null
          version: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          applies_to: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          name: string
          organization_id: string
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Update: {
          active?: boolean
          applies_to?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          name?: string
          organization_id?: string
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "assessment_templates_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      assessments: {
        Row: {
          assessed_on: string
          batch_id: string | null
          beneficiary_id: string | null
          created_at: string
          created_by: string | null
          id: string
          note: string | null
          organization_id: string
          template_id: string
          updated_at: string
          updated_by: string | null
          volunteer_id: string | null
        }
        ComputedFields: never
        Insert: {
          assessed_on: string
          batch_id?: string | null
          beneficiary_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          note?: string | null
          organization_id: string
          template_id: string
          updated_at?: string
          updated_by?: string | null
          volunteer_id?: string | null
        }
        Update: {
          assessed_on?: string
          batch_id?: string | null
          beneficiary_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          note?: string | null
          organization_id?: string
          template_id?: string
          updated_at?: string
          updated_by?: string | null
          volunteer_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "assessments_organization_id_batch_id_fkey"
            columns: ["organization_id", "batch_id"]
            isOneToOne: false
            referencedRelation: "batches"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "assessments_organization_id_beneficiary_id_fkey"
            columns: ["organization_id", "beneficiary_id"]
            isOneToOne: false
            referencedRelation: "beneficiaries"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "assessments_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessments_organization_id_template_id_fkey"
            columns: ["organization_id", "template_id"]
            isOneToOne: false
            referencedRelation: "assessment_templates"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "assessments_organization_id_volunteer_id_fkey"
            columns: ["organization_id", "volunteer_id"]
            isOneToOne: false
            referencedRelation: "volunteers"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      association_members: {
        Row: {
          active: boolean
          created_at: string
          created_by: string | null
          email: string | null
          fee: number
          governing_body: boolean
          id: string
          joined_on: string
          name: string
          number: string
          organization_id: string
          phone: string | null
          remarks: string | null
          type_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          email?: string | null
          fee?: number
          governing_body?: boolean
          id?: string
          joined_on: string
          name: string
          number: string
          organization_id: string
          phone?: string | null
          remarks?: string | null
          type_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          email?: string | null
          fee?: number
          governing_body?: boolean
          id?: string
          joined_on?: string
          name?: string
          number?: string
          organization_id?: string
          phone?: string | null
          remarks?: string | null
          type_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "association_members_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "association_members_organization_id_type_id_fkey"
            columns: ["organization_id", "type_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      attendance: {
        Row: {
          created_at: string
          created_by: string | null
          day: string
          employee_id: string
          mark: string
          organization_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          day: string
          employee_id: string
          mark: string
          organization_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          day?: string
          employee_id?: string
          mark?: string
          organization_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "attendance_organization_id_employee_id_fkey"
            columns: ["organization_id", "employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "attendance_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_log: {
        Row: {
          action: string
          at: string
          changes: Json | null
          id: number
          organization_id: string | null
          record_id: string | null
          table_name: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          at?: string
          changes?: Json | null
          id?: never
          organization_id?: string | null
          record_id?: string | null
          table_name: string
          user_id?: string | null
        }
        Update: {
          action?: string
          at?: string
          changes?: Json | null
          id?: never
          organization_id?: string | null
          record_id?: string | null
          table_name?: string
          user_id?: string | null
        }
        Relationships: []
      }
      batch_coordinators: {
        Row: {
          batch_id: string
          created_at: string
          created_by: string | null
          member_id: string
          organization_id: string
          sort: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          created_at?: string
          created_by?: string | null
          member_id: string
          organization_id: string
          sort: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          batch_id?: string
          created_at?: string
          created_by?: string | null
          member_id?: string
          organization_id?: string
          sort?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "batch_coordinators_organization_id_batch_id_fkey"
            columns: ["organization_id", "batch_id"]
            isOneToOne: false
            referencedRelation: "batches"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "batch_coordinators_organization_id_member_id_fkey"
            columns: ["organization_id", "member_id"]
            isOneToOne: false
            referencedRelation: "organization_members"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      batch_members: {
        Row: {
          batch_id: string
          beneficiary_id: string
          created_at: string
          created_by: string | null
          id: string
          joined_on: string
          left_on: string | null
          organization_id: string
          outcome: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          beneficiary_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          joined_on?: string
          left_on?: string | null
          organization_id: string
          outcome?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          batch_id?: string
          beneficiary_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          joined_on?: string
          left_on?: string | null
          organization_id?: string
          outcome?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "batch_members_organization_id_batch_id_fkey"
            columns: ["organization_id", "batch_id"]
            isOneToOne: false
            referencedRelation: "batches"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "batch_members_organization_id_beneficiary_id_fkey"
            columns: ["organization_id", "beneficiary_id"]
            isOneToOne: false
            referencedRelation: "beneficiaries"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      batches: {
        Row: {
          branch_id: string
          close_note: string | null
          closed_on: string | null
          created_at: string
          created_by: string | null
          description: string | null
          formed_on: string
          id: string
          name: string
          organization_id: string
          program_id: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          branch_id: string
          close_note?: string | null
          closed_on?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          formed_on: string
          id?: string
          name: string
          organization_id: string
          program_id?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          branch_id?: string
          close_note?: string | null
          closed_on?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          formed_on?: string
          id?: string
          name?: string
          organization_id?: string
          program_id?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "batches_organization_id_branch_id_fkey"
            columns: ["organization_id", "branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "batches_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "batches_organization_id_program_id_fkey"
            columns: ["organization_id", "program_id"]
            isOneToOne: false
            referencedRelation: "programs"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      beneficiaries: {
        Row: {
          branch_id: string
          created_at: string
          created_by: string | null
          data: NonNullable<Json>
          file_no: string
          id: string
          manager_id: string | null
          name: string
          organization_id: string
          phone: string | null
          photo_file_id: string | null
          registered_on: string
          status_id: string
          trashed_at: string | null
          type_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          branch_id: string
          created_at?: string
          created_by?: string | null
          data?: NonNullable<Json>
          file_no: string
          id?: string
          manager_id?: string | null
          name: string
          organization_id: string
          phone?: string | null
          photo_file_id?: string | null
          registered_on?: string
          status_id: string
          trashed_at?: string | null
          type_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          branch_id?: string
          created_at?: string
          created_by?: string | null
          data?: NonNullable<Json>
          file_no?: string
          id?: string
          manager_id?: string | null
          name?: string
          organization_id?: string
          phone?: string | null
          photo_file_id?: string | null
          registered_on?: string
          status_id?: string
          trashed_at?: string | null
          type_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "beneficiaries_organization_id_branch_id_fkey"
            columns: ["organization_id", "branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "beneficiaries_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "beneficiaries_organization_id_manager_id_fkey"
            columns: ["organization_id", "manager_id"]
            isOneToOne: false
            referencedRelation: "organization_members"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "beneficiaries_organization_id_photo_file_id_fkey"
            columns: ["organization_id", "photo_file_id"]
            isOneToOne: false
            referencedRelation: "files"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "beneficiaries_organization_id_status_id_fkey"
            columns: ["organization_id", "status_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "beneficiaries_organization_id_type_id_fkey"
            columns: ["organization_id", "type_id"]
            isOneToOne: false
            referencedRelation: "record_types"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      beneficiary_bank: {
        Row: {
          account_holder: string
          account_last4: string
          account_number_encrypted: string
          account_type: string | null
          bank_name: string
          beneficiary_id: string
          branch_name: string | null
          created_at: string
          created_by: string | null
          ifsc: string | null
          joint_holder: string | null
          organization_id: string
          remarks: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          account_holder: string
          account_last4: string
          account_number_encrypted: string
          account_type?: string | null
          bank_name: string
          beneficiary_id: string
          branch_name?: string | null
          created_at?: string
          created_by?: string | null
          ifsc?: string | null
          joint_holder?: string | null
          organization_id: string
          remarks?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          account_holder?: string
          account_last4?: string
          account_number_encrypted?: string
          account_type?: string | null
          bank_name?: string
          beneficiary_id?: string
          branch_name?: string | null
          created_at?: string
          created_by?: string | null
          ifsc?: string | null
          joint_holder?: string | null
          organization_id?: string
          remarks?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "beneficiary_bank_organization_id_beneficiary_id_fkey"
            columns: ["organization_id", "beneficiary_id"]
            isOneToOne: false
            referencedRelation: "beneficiaries"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "beneficiary_bank_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      beneficiary_branch_changes: {
        Row: {
          beneficiary_id: string
          changed_on: string
          created_at: string
          created_by: string | null
          from_branch_id: string
          id: string
          organization_id: string
          reason: string | null
          to_branch_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          beneficiary_id: string
          changed_on: string
          created_at?: string
          created_by?: string | null
          from_branch_id: string
          id?: string
          organization_id: string
          reason?: string | null
          to_branch_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          beneficiary_id?: string
          changed_on?: string
          created_at?: string
          created_by?: string | null
          from_branch_id?: string
          id?: string
          organization_id?: string
          reason?: string | null
          to_branch_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "beneficiary_branch_changes_organization_id_beneficiary_id_fkey"
            columns: ["organization_id", "beneficiary_id"]
            isOneToOne: false
            referencedRelation: "beneficiaries"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "beneficiary_branch_changes_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "beneficiary_branch_changes_organization_id_from_branch_id_fkey"
            columns: ["organization_id", "from_branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "beneficiary_branch_changes_organization_id_to_branch_id_fkey"
            columns: ["organization_id", "to_branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      beneficiary_consents: {
        Row: {
          beneficiary_id: string
          created_at: string
          created_by: string | null
          file_id: string | null
          given_by: string
          given_on: string
          id: string
          method: string
          organization_id: string
          purpose: string
          relationship: string | null
          updated_at: string
          updated_by: string | null
          withdrawn_on: string | null
          withdrawn_reason: string | null
        }
        ComputedFields: never
        Insert: {
          beneficiary_id: string
          created_at?: string
          created_by?: string | null
          file_id?: string | null
          given_by: string
          given_on?: string
          id?: string
          method: string
          organization_id: string
          purpose: string
          relationship?: string | null
          updated_at?: string
          updated_by?: string | null
          withdrawn_on?: string | null
          withdrawn_reason?: string | null
        }
        Update: {
          beneficiary_id?: string
          created_at?: string
          created_by?: string | null
          file_id?: string | null
          given_by?: string
          given_on?: string
          id?: string
          method?: string
          organization_id?: string
          purpose?: string
          relationship?: string | null
          updated_at?: string
          updated_by?: string | null
          withdrawn_on?: string | null
          withdrawn_reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "beneficiary_consents_organization_id_beneficiary_id_fkey"
            columns: ["organization_id", "beneficiary_id"]
            isOneToOne: false
            referencedRelation: "beneficiaries"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "beneficiary_consents_organization_id_file_id_fkey"
            columns: ["organization_id", "file_id"]
            isOneToOne: false
            referencedRelation: "files"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "beneficiary_consents_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      beneficiary_entries: {
        Row: {
          beneficiary_id: string
          created_at: string
          created_by: string | null
          data: NonNullable<Json>
          id: string
          is_list: boolean
          organization_id: string
          section_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          beneficiary_id: string
          created_at?: string
          created_by?: string | null
          data?: NonNullable<Json>
          id?: string
          is_list?: boolean
          organization_id: string
          section_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          beneficiary_id?: string
          created_at?: string
          created_by?: string | null
          data?: NonNullable<Json>
          id?: string
          is_list?: boolean
          organization_id?: string
          section_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "beneficiary_entries_organization_id_beneficiary_id_fkey"
            columns: ["organization_id", "beneficiary_id"]
            isOneToOne: false
            referencedRelation: "beneficiaries"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "beneficiary_entries_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "beneficiary_entries_organization_id_section_id_fkey"
            columns: ["organization_id", "section_id"]
            isOneToOne: false
            referencedRelation: "form_sections"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      beneficiary_programs: {
        Row: {
          beneficiary_id: string
          created_at: string
          created_by: string | null
          id: string
          joined_on: string
          left_on: string | null
          note: string | null
          organization_id: string
          program_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          beneficiary_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          joined_on?: string
          left_on?: string | null
          note?: string | null
          organization_id: string
          program_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          beneficiary_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          joined_on?: string
          left_on?: string | null
          note?: string | null
          organization_id?: string
          program_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "beneficiary_programs_organization_id_beneficiary_id_fkey"
            columns: ["organization_id", "beneficiary_id"]
            isOneToOne: false
            referencedRelation: "beneficiaries"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "beneficiary_programs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "beneficiary_programs_organization_id_program_id_fkey"
            columns: ["organization_id", "program_id"]
            isOneToOne: false
            referencedRelation: "programs"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      beneficiary_status_changes: {
        Row: {
          beneficiary_id: string
          changed_on: string
          created_at: string
          created_by: string | null
          from_status_id: string
          id: string
          organization_id: string
          reason: string | null
          to_status_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          beneficiary_id: string
          changed_on: string
          created_at?: string
          created_by?: string | null
          from_status_id: string
          id?: string
          organization_id: string
          reason?: string | null
          to_status_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          beneficiary_id?: string
          changed_on?: string
          created_at?: string
          created_by?: string | null
          from_status_id?: string
          id?: string
          organization_id?: string
          reason?: string | null
          to_status_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "beneficiary_status_changes_organization_id_beneficiary_id_fkey"
            columns: ["organization_id", "beneficiary_id"]
            isOneToOne: false
            referencedRelation: "beneficiaries"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "beneficiary_status_changes_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "beneficiary_status_changes_organization_id_from_status_id_fkey"
            columns: ["organization_id", "from_status_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "beneficiary_status_changes_organization_id_to_status_id_fkey"
            columns: ["organization_id", "to_status_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      board_member_ids: {
        Row: {
          aadhaar_last4: string | null
          board_member_id: string
          created_at: string
          created_by: string | null
          organization_id: string
          pan_encrypted: string | null
          pan_last4: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          aadhaar_last4?: string | null
          board_member_id: string
          created_at?: string
          created_by?: string | null
          organization_id: string
          pan_encrypted?: string | null
          pan_last4?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          aadhaar_last4?: string | null
          board_member_id?: string
          created_at?: string
          created_by?: string | null
          organization_id?: string
          pan_encrypted?: string | null
          pan_last4?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "board_member_ids_organization_id_board_member_id_fkey"
            columns: ["organization_id", "board_member_id"]
            isOneToOne: false
            referencedRelation: "board_members"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "board_member_ids_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      board_members: {
        Row: {
          created_at: string
          created_by: string | null
          email: string | null
          ends_on: string | null
          id: string
          is_signatory: boolean
          name: string
          organization_id: string
          phone: string | null
          photo_file_id: string | null
          role_id: string
          starts_on: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          email?: string | null
          ends_on?: string | null
          id?: string
          is_signatory?: boolean
          name: string
          organization_id: string
          phone?: string | null
          photo_file_id?: string | null
          role_id: string
          starts_on: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          email?: string | null
          ends_on?: string | null
          id?: string
          is_signatory?: boolean
          name?: string
          organization_id?: string
          phone?: string | null
          photo_file_id?: string | null
          role_id?: string
          starts_on?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "board_members_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "board_members_organization_id_photo_file_id_fkey"
            columns: ["organization_id", "photo_file_id"]
            isOneToOne: false
            referencedRelation: "files"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "board_members_organization_id_role_id_fkey"
            columns: ["organization_id", "role_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      branches: {
        Row: {
          active: boolean
          address_1: string | null
          address_2: string | null
          address_3: string | null
          city: string | null
          code: string
          contact_person: string | null
          country: string | null
          created_at: string
          created_by: string | null
          district: string | null
          email: string | null
          fax: string | null
          id: string
          name: string
          organization_id: string
          phone: string | null
          pin_code: string | null
          reports_to: string | null
          state: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          address_1?: string | null
          address_2?: string | null
          address_3?: string | null
          city?: string | null
          code: string
          contact_person?: string | null
          country?: string | null
          created_at?: string
          created_by?: string | null
          district?: string | null
          email?: string | null
          fax?: string | null
          id?: string
          name: string
          organization_id: string
          phone?: string | null
          pin_code?: string | null
          reports_to?: string | null
          state?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          active?: boolean
          address_1?: string | null
          address_2?: string | null
          address_3?: string | null
          city?: string | null
          code?: string
          contact_person?: string | null
          country?: string | null
          created_at?: string
          created_by?: string | null
          district?: string | null
          email?: string | null
          fax?: string | null
          id?: string
          name?: string
          organization_id?: string
          phone?: string | null
          pin_code?: string | null
          reports_to?: string | null
          state?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "branches_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "branches_organization_id_reports_to_fkey"
            columns: ["organization_id", "reports_to"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      camp_members: {
        Row: {
          beneficiary_id: string
          camp_id: string
          created_at: string
          created_by: string | null
          organization_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          beneficiary_id: string
          camp_id: string
          created_at?: string
          created_by?: string | null
          organization_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          beneficiary_id?: string
          camp_id?: string
          created_at?: string
          created_by?: string | null
          organization_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "camp_members_organization_id_beneficiary_id_fkey"
            columns: ["organization_id", "beneficiary_id"]
            isOneToOne: false
            referencedRelation: "beneficiaries"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "camp_members_organization_id_camp_id_fkey"
            columns: ["organization_id", "camp_id"]
            isOneToOne: false
            referencedRelation: "camps"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      camps: {
        Row: {
          branch_id: string
          created_at: string
          created_by: string | null
          department_id: string | null
          donor_id: string | null
          ends_on: string
          file_id: string | null
          funder: string | null
          id: string
          name: string
          note: string | null
          organization_id: string
          place_id: string | null
          program_id: string | null
          provider_id: string | null
          starts_on: string
          type_id: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          branch_id: string
          created_at?: string
          created_by?: string | null
          department_id?: string | null
          donor_id?: string | null
          ends_on: string
          file_id?: string | null
          funder?: string | null
          id?: string
          name: string
          note?: string | null
          organization_id: string
          place_id?: string | null
          program_id?: string | null
          provider_id?: string | null
          starts_on: string
          type_id?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          branch_id?: string
          created_at?: string
          created_by?: string | null
          department_id?: string | null
          donor_id?: string | null
          ends_on?: string
          file_id?: string | null
          funder?: string | null
          id?: string
          name?: string
          note?: string | null
          organization_id?: string
          place_id?: string | null
          program_id?: string | null
          provider_id?: string | null
          starts_on?: string
          type_id?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "camps_organization_id_branch_id_fkey"
            columns: ["organization_id", "branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "camps_organization_id_department_id_fkey"
            columns: ["organization_id", "department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "camps_organization_id_donor_id_fkey"
            columns: ["organization_id", "donor_id"]
            isOneToOne: false
            referencedRelation: "donors"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "camps_organization_id_file_id_fkey"
            columns: ["organization_id", "file_id"]
            isOneToOne: false
            referencedRelation: "files"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "camps_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "camps_organization_id_place_id_fkey"
            columns: ["organization_id", "place_id"]
            isOneToOne: false
            referencedRelation: "places"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "camps_organization_id_program_id_fkey"
            columns: ["organization_id", "program_id"]
            isOneToOne: false
            referencedRelation: "programs"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "camps_organization_id_provider_id_fkey"
            columns: ["organization_id", "provider_id"]
            isOneToOne: false
            referencedRelation: "service_providers"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "camps_organization_id_type_id_fkey"
            columns: ["organization_id", "type_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      compliance_filings: {
        Row: {
          acknowledgement: string | null
          created_at: string
          created_by: string | null
          due_on: string
          file_id: string | null
          filed_on: string | null
          id: string
          organization_id: string
          owner_id: string
          period: string
          remarks: string | null
          status: string
          type_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          acknowledgement?: string | null
          created_at?: string
          created_by?: string | null
          due_on: string
          file_id?: string | null
          filed_on?: string | null
          id?: string
          organization_id: string
          owner_id: string
          period: string
          remarks?: string | null
          status?: string
          type_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          acknowledgement?: string | null
          created_at?: string
          created_by?: string | null
          due_on?: string
          file_id?: string | null
          filed_on?: string | null
          id?: string
          organization_id?: string
          owner_id?: string
          period?: string
          remarks?: string | null
          status?: string
          type_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "compliance_filings_organization_id_file_id_fkey"
            columns: ["organization_id", "file_id"]
            isOneToOne: false
            referencedRelation: "files"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "compliance_filings_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "compliance_filings_organization_id_owner_id_fkey"
            columns: ["organization_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "organization_members"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "compliance_filings_organization_id_type_id_fkey"
            columns: ["organization_id", "type_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      compliance_reminders: {
        Row: {
          due_on: string
          kind: string
          organization_id: string
          record_id: string
          sent_at: string
          stage: string
        }
        ComputedFields: never
        Insert: {
          due_on: string
          kind: string
          organization_id: string
          record_id: string
          sent_at?: string
          stage: string
        }
        Update: {
          due_on?: string
          kind?: string
          organization_id?: string
          record_id?: string
          sent_at?: string
          stage?: string
        }
        Relationships: [
          {
            foreignKeyName: "compliance_reminders_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      content_post_photos: {
        Row: {
          organization_id: string
          photo_id: string
          post_id: string
          sort: number
        }
        ComputedFields: never
        Insert: {
          organization_id: string
          photo_id: string
          post_id: string
          sort?: number
        }
        Update: {
          organization_id?: string
          photo_id?: string
          post_id?: string
          sort?: number
        }
        Relationships: [
          {
            foreignKeyName: "content_post_photos_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_post_photos_organization_id_photo_id_fkey"
            columns: ["organization_id", "photo_id"]
            isOneToOne: false
            referencedRelation: "photos"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "content_post_photos_organization_id_post_id_fkey"
            columns: ["organization_id", "post_id"]
            isOneToOne: false
            referencedRelation: "content_posts"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      content_posts: {
        Row: {
          assigned_to: string | null
          brief: string | null
          call_to_action: string | null
          caption: string | null
          created_at: string
          created_by: string | null
          day_name: string | null
          format_id: string
          goal_id: string | null
          hashtags: string | null
          id: string
          link: string | null
          organization_id: string
          pillar_id: string | null
          platform_id: string
          program_id: string | null
          publish_on: string | null
          stage_id: string
          status_id: string
          title: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          brief?: string | null
          call_to_action?: string | null
          caption?: string | null
          created_at?: string
          created_by?: string | null
          day_name?: string | null
          format_id: string
          goal_id?: string | null
          hashtags?: string | null
          id?: string
          link?: string | null
          organization_id: string
          pillar_id?: string | null
          platform_id: string
          program_id?: string | null
          publish_on?: string | null
          stage_id: string
          status_id: string
          title: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          assigned_to?: string | null
          brief?: string | null
          call_to_action?: string | null
          caption?: string | null
          created_at?: string
          created_by?: string | null
          day_name?: string | null
          format_id?: string
          goal_id?: string | null
          hashtags?: string | null
          id?: string
          link?: string | null
          organization_id?: string
          pillar_id?: string | null
          platform_id?: string
          program_id?: string | null
          publish_on?: string | null
          stage_id?: string
          status_id?: string
          title?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "content_posts_organization_id_assigned_to_fkey"
            columns: ["organization_id", "assigned_to"]
            isOneToOne: false
            referencedRelation: "organization_members"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "content_posts_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_posts_organization_id_format_id_fkey"
            columns: ["organization_id", "format_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "content_posts_organization_id_goal_id_fkey"
            columns: ["organization_id", "goal_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "content_posts_organization_id_pillar_id_fkey"
            columns: ["organization_id", "pillar_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "content_posts_organization_id_platform_id_fkey"
            columns: ["organization_id", "platform_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "content_posts_organization_id_program_id_fkey"
            columns: ["organization_id", "program_id"]
            isOneToOne: false
            referencedRelation: "programs"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "content_posts_organization_id_stage_id_fkey"
            columns: ["organization_id", "stage_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "content_posts_organization_id_status_id_fkey"
            columns: ["organization_id", "status_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      departments: {
        Row: {
          active: boolean
          created_at: string
          created_by: string | null
          id: string
          name: string
          organization_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          organization_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          organization_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "departments_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      donation_receipts: {
        Row: {
          amount: number
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          created_at: string
          created_by: string | null
          details: NonNullable<Json>
          donation_id: string | null
          donor_id: string
          donor_pan_encrypted: string | null
          gift_on: string
          id: string
          in_kind_id: string | null
          issued_on: string
          number: string
          organization_id: string
          sent_at: string | null
          sent_to: string | null
          series: string
          tax_benefit: boolean
          tax_reason: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          created_at?: string
          created_by?: string | null
          details: NonNullable<Json>
          donation_id?: string | null
          donor_id: string
          donor_pan_encrypted?: string | null
          gift_on: string
          id?: string
          in_kind_id?: string | null
          issued_on: string
          number: string
          organization_id: string
          sent_at?: string | null
          sent_to?: string | null
          series: string
          tax_benefit: boolean
          tax_reason?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          amount?: number
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          created_at?: string
          created_by?: string | null
          details?: NonNullable<Json>
          donation_id?: string | null
          donor_id?: string
          donor_pan_encrypted?: string | null
          gift_on?: string
          id?: string
          in_kind_id?: string | null
          issued_on?: string
          number?: string
          organization_id?: string
          sent_at?: string | null
          sent_to?: string | null
          series?: string
          tax_benefit?: boolean
          tax_reason?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "donation_receipts_organization_id_donation_id_fkey"
            columns: ["organization_id", "donation_id"]
            isOneToOne: false
            referencedRelation: "donations"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "donation_receipts_organization_id_donor_id_fkey"
            columns: ["organization_id", "donor_id"]
            isOneToOne: false
            referencedRelation: "donors"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "donation_receipts_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "donation_receipts_organization_id_in_kind_id_fkey"
            columns: ["organization_id", "in_kind_id"]
            isOneToOne: false
            referencedRelation: "in_kind_donations"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      donation_status_changes: {
        Row: {
          changed_on: string
          created_at: string
          created_by: string | null
          donation_id: string
          from_status_id: string
          id: string
          organization_id: string
          reason: string | null
          to_status_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          changed_on: string
          created_at?: string
          created_by?: string | null
          donation_id: string
          from_status_id: string
          id?: string
          organization_id: string
          reason?: string | null
          to_status_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          changed_on?: string
          created_at?: string
          created_by?: string | null
          donation_id?: string
          from_status_id?: string
          id?: string
          organization_id?: string
          reason?: string | null
          to_status_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "donation_status_changes_organization_id_donation_id_fkey"
            columns: ["organization_id", "donation_id"]
            isOneToOne: false
            referencedRelation: "donations"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "donation_status_changes_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "donation_status_changes_organization_id_from_status_id_fkey"
            columns: ["organization_id", "from_status_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "donation_status_changes_organization_id_to_status_id_fkey"
            columns: ["organization_id", "to_status_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      donations: {
        Row: {
          account_id: string | null
          amount: number
          amount_inr: number
          bank_details: string | null
          category_id: string
          created_at: string
          created_by: string | null
          currency: string
          donated_on: string
          donor_id: string
          exchange_rate: number
          id: string
          instrument_date: string | null
          is_foreign: boolean
          method_id: string
          organization_id: string
          plan_id: string
          program_id: string | null
          purpose_id: string | null
          reference: string | null
          remarks: string | null
          source_id: string | null
          status_id: string
          tax_benefit: boolean
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          amount: number
          amount_inr?: never
          bank_details?: string | null
          category_id: string
          created_at?: string
          created_by?: string | null
          currency?: string
          donated_on: string
          donor_id: string
          exchange_rate?: number
          id?: string
          instrument_date?: string | null
          is_foreign?: boolean
          method_id: string
          organization_id: string
          plan_id: string
          program_id?: string | null
          purpose_id?: string | null
          reference?: string | null
          remarks?: string | null
          source_id?: string | null
          status_id: string
          tax_benefit?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          account_id?: string | null
          amount?: number
          amount_inr?: never
          bank_details?: string | null
          category_id?: string
          created_at?: string
          created_by?: string | null
          currency?: string
          donated_on?: string
          donor_id?: string
          exchange_rate?: number
          id?: string
          instrument_date?: string | null
          is_foreign?: boolean
          method_id?: string
          organization_id?: string
          plan_id?: string
          program_id?: string | null
          purpose_id?: string | null
          reference?: string | null
          remarks?: string | null
          source_id?: string | null
          status_id?: string
          tax_benefit?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "donations_organization_id_account_id_fkey"
            columns: ["organization_id", "account_id"]
            isOneToOne: false
            referencedRelation: "payment_sources"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "donations_organization_id_category_id_fkey"
            columns: ["organization_id", "category_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "donations_organization_id_donor_id_fkey"
            columns: ["organization_id", "donor_id"]
            isOneToOne: false
            referencedRelation: "donors"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "donations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "donations_organization_id_method_id_fkey"
            columns: ["organization_id", "method_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "donations_organization_id_plan_id_fkey"
            columns: ["organization_id", "plan_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "donations_organization_id_program_id_fkey"
            columns: ["organization_id", "program_id"]
            isOneToOne: false
            referencedRelation: "programs"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "donations_organization_id_purpose_id_fkey"
            columns: ["organization_id", "purpose_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "donations_organization_id_source_id_fkey"
            columns: ["organization_id", "source_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "donations_organization_id_status_id_fkey"
            columns: ["organization_id", "status_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      donor_beneficiaries: {
        Row: {
          beneficiary_id: string
          created_at: string
          created_by: string | null
          donor_id: string
          note: string | null
          organization_id: string
          since: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          beneficiary_id: string
          created_at?: string
          created_by?: string | null
          donor_id: string
          note?: string | null
          organization_id: string
          since?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          beneficiary_id?: string
          created_at?: string
          created_by?: string | null
          donor_id?: string
          note?: string | null
          organization_id?: string
          since?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "donor_beneficiaries_organization_id_beneficiary_id_fkey"
            columns: ["organization_id", "beneficiary_id"]
            isOneToOne: false
            referencedRelation: "beneficiaries"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "donor_beneficiaries_organization_id_donor_id_fkey"
            columns: ["organization_id", "donor_id"]
            isOneToOne: false
            referencedRelation: "donors"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "donor_beneficiaries_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      donor_engagements: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          direction: string
          donor_id: string
          engaged_on: string
          id: string
          led_to_donation: boolean
          medium_id: string
          member_id: string
          organization_id: string
          plan_id: string | null
          remarks: string | null
          subject: string
          type_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          direction: string
          donor_id: string
          engaged_on: string
          id?: string
          led_to_donation?: boolean
          medium_id: string
          member_id: string
          organization_id: string
          plan_id?: string | null
          remarks?: string | null
          subject: string
          type_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          direction?: string
          donor_id?: string
          engaged_on?: string
          id?: string
          led_to_donation?: boolean
          medium_id?: string
          member_id?: string
          organization_id?: string
          plan_id?: string | null
          remarks?: string | null
          subject?: string
          type_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "donor_engagements_organization_id_donor_id_fkey"
            columns: ["organization_id", "donor_id"]
            isOneToOne: false
            referencedRelation: "donors"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "donor_engagements_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "donor_engagements_organization_id_medium_id_fkey"
            columns: ["organization_id", "medium_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "donor_engagements_organization_id_member_id_fkey"
            columns: ["organization_id", "member_id"]
            isOneToOne: false
            referencedRelation: "organization_members"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "donor_engagements_organization_id_plan_id_fkey"
            columns: ["organization_id", "plan_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "donor_engagements_organization_id_type_id_fkey"
            columns: ["organization_id", "type_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      donor_entries: {
        Row: {
          created_at: string
          created_by: string | null
          data: NonNullable<Json>
          donor_id: string
          id: string
          is_list: boolean
          organization_id: string
          section_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          data?: NonNullable<Json>
          donor_id: string
          id?: string
          is_list?: boolean
          organization_id: string
          section_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          data?: NonNullable<Json>
          donor_id?: string
          id?: string
          is_list?: boolean
          organization_id?: string
          section_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "donor_entries_organization_id_donor_id_fkey"
            columns: ["organization_id", "donor_id"]
            isOneToOne: false
            referencedRelation: "donors"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "donor_entries_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "donor_entries_organization_id_section_id_fkey"
            columns: ["organization_id", "section_id"]
            isOneToOne: false
            referencedRelation: "form_sections"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      donor_private: {
        Row: {
          created_at: string
          created_by: string | null
          donor_id: string
          organization_id: string
          other_id_encrypted: string | null
          other_id_last4: string | null
          other_id_type: string | null
          pan_encrypted: string | null
          pan_hash: string | null
          pan_last4: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          donor_id: string
          organization_id: string
          other_id_encrypted?: string | null
          other_id_last4?: string | null
          other_id_type?: string | null
          pan_encrypted?: string | null
          pan_hash?: string | null
          pan_last4?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          donor_id?: string
          organization_id?: string
          other_id_encrypted?: string | null
          other_id_last4?: string | null
          other_id_type?: string | null
          pan_encrypted?: string | null
          pan_hash?: string | null
          pan_last4?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "donor_private_organization_id_donor_id_fkey"
            columns: ["organization_id", "donor_id"]
            isOneToOne: false
            referencedRelation: "donors"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "donor_private_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      donors: {
        Row: {
          created_at: string
          created_by: string | null
          data: NonNullable<Json>
          email: string | null
          file_no: string
          id: string
          name: string
          organization_id: string
          phone: string | null
          registered_on: string
          status_id: string
          tax_status_id: string
          trashed_at: string | null
          type_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          data?: NonNullable<Json>
          email?: string | null
          file_no: string
          id?: string
          name: string
          organization_id: string
          phone?: string | null
          registered_on?: string
          status_id: string
          tax_status_id: string
          trashed_at?: string | null
          type_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          data?: NonNullable<Json>
          email?: string | null
          file_no?: string
          id?: string
          name?: string
          organization_id?: string
          phone?: string | null
          registered_on?: string
          status_id?: string
          tax_status_id?: string
          trashed_at?: string | null
          type_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "donors_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "donors_organization_id_status_id_fkey"
            columns: ["organization_id", "status_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "donors_organization_id_tax_status_id_fkey"
            columns: ["organization_id", "tax_status_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "donors_organization_id_type_id_fkey"
            columns: ["organization_id", "type_id"]
            isOneToOne: false
            referencedRelation: "record_types"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      employee_entries: {
        Row: {
          created_at: string
          created_by: string | null
          data: NonNullable<Json>
          employee_id: string
          id: string
          is_list: boolean
          organization_id: string
          section_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          data?: NonNullable<Json>
          employee_id: string
          id?: string
          is_list?: boolean
          organization_id: string
          section_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          data?: NonNullable<Json>
          employee_id?: string
          id?: string
          is_list?: boolean
          organization_id?: string
          section_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "employee_entries_organization_id_employee_id_fkey"
            columns: ["organization_id", "employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "employee_entries_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employee_entries_organization_id_section_id_fkey"
            columns: ["organization_id", "section_id"]
            isOneToOne: false
            referencedRelation: "form_sections"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      employee_pay: {
        Row: {
          basic: number
          created_at: string
          created_by: string | null
          employee_id: string
          esi_member: boolean
          hra: number
          id: string
          organization_id: string
          other_allowance: number
          pf_above_ceiling: boolean
          pf_member: boolean
          professional_tax: number
          starts_on: string
          tds: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          basic: number
          created_at?: string
          created_by?: string | null
          employee_id: string
          esi_member?: boolean
          hra?: number
          id?: string
          organization_id: string
          other_allowance?: number
          pf_above_ceiling?: boolean
          pf_member?: boolean
          professional_tax?: number
          starts_on: string
          tds?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          basic?: number
          created_at?: string
          created_by?: string | null
          employee_id?: string
          esi_member?: boolean
          hra?: number
          id?: string
          organization_id?: string
          other_allowance?: number
          pf_above_ceiling?: boolean
          pf_member?: boolean
          professional_tax?: number
          starts_on?: string
          tds?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "employee_pay_organization_id_employee_id_fkey"
            columns: ["organization_id", "employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "employee_pay_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      employee_private: {
        Row: {
          aadhaar_last4: string | null
          account_encrypted: string | null
          account_holder: string | null
          account_last4: string | null
          bank_name: string | null
          created_at: string
          created_by: string | null
          employee_id: string
          esi_number: string | null
          ifsc: string | null
          organization_id: string
          pan_encrypted: string | null
          pan_hash: string | null
          pan_last4: string | null
          uan: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          aadhaar_last4?: string | null
          account_encrypted?: string | null
          account_holder?: string | null
          account_last4?: string | null
          bank_name?: string | null
          created_at?: string
          created_by?: string | null
          employee_id: string
          esi_number?: string | null
          ifsc?: string | null
          organization_id: string
          pan_encrypted?: string | null
          pan_hash?: string | null
          pan_last4?: string | null
          uan?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          aadhaar_last4?: string | null
          account_encrypted?: string | null
          account_holder?: string | null
          account_last4?: string | null
          bank_name?: string | null
          created_at?: string
          created_by?: string | null
          employee_id?: string
          esi_number?: string | null
          ifsc?: string | null
          organization_id?: string
          pan_encrypted?: string | null
          pan_hash?: string | null
          pan_last4?: string | null
          uan?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "employee_private_organization_id_employee_id_fkey"
            columns: ["organization_id", "employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "employee_private_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      employees: {
        Row: {
          branch_id: string
          code: string | null
          created_at: string
          created_by: string | null
          data: NonNullable<Json>
          department_id: string | null
          designation_id: string | null
          email: string | null
          fcra_funded: boolean
          id: string
          joined_on: string
          left_on: string | null
          left_reason: string | null
          member_id: string | null
          name: string
          organization_id: string
          pay_basis: string
          phone: string | null
          photo_file_id: string | null
          probation_ends_on: string | null
          reports_to: string | null
          status_id: string | null
          type_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          branch_id: string
          code?: string | null
          created_at?: string
          created_by?: string | null
          data?: NonNullable<Json>
          department_id?: string | null
          designation_id?: string | null
          email?: string | null
          fcra_funded?: boolean
          id?: string
          joined_on: string
          left_on?: string | null
          left_reason?: string | null
          member_id?: string | null
          name: string
          organization_id: string
          pay_basis?: string
          phone?: string | null
          photo_file_id?: string | null
          probation_ends_on?: string | null
          reports_to?: string | null
          status_id?: string | null
          type_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          branch_id?: string
          code?: string | null
          created_at?: string
          created_by?: string | null
          data?: NonNullable<Json>
          department_id?: string | null
          designation_id?: string | null
          email?: string | null
          fcra_funded?: boolean
          id?: string
          joined_on?: string
          left_on?: string | null
          left_reason?: string | null
          member_id?: string | null
          name?: string
          organization_id?: string
          pay_basis?: string
          phone?: string | null
          photo_file_id?: string | null
          probation_ends_on?: string | null
          reports_to?: string | null
          status_id?: string | null
          type_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "employees_organization_id_branch_id_fkey"
            columns: ["organization_id", "branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "employees_organization_id_department_id_fkey"
            columns: ["organization_id", "department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "employees_organization_id_designation_id_fkey"
            columns: ["organization_id", "designation_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "employees_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employees_organization_id_member_id_fkey"
            columns: ["organization_id", "member_id"]
            isOneToOne: true
            referencedRelation: "organization_members"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "employees_organization_id_photo_file_id_fkey"
            columns: ["organization_id", "photo_file_id"]
            isOneToOne: false
            referencedRelation: "files"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "employees_organization_id_reports_to_fkey"
            columns: ["organization_id", "reports_to"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "employees_organization_id_status_id_fkey"
            columns: ["organization_id", "status_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "employees_organization_id_type_id_fkey"
            columns: ["organization_id", "type_id"]
            isOneToOne: false
            referencedRelation: "record_types"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      entities: {
        Row: {
          key: string
          module: string
          name: string
          private_permission: string | null
        }
        ComputedFields: never
        Insert: {
          key: string
          module: string
          name: string
          private_permission?: string | null
        }
        Update: {
          key?: string
          module?: string
          name?: string
          private_permission?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "entities_module_fkey"
            columns: ["module"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["key"]
          },
          {
            foreignKeyName: "entities_private_permission_fkey"
            columns: ["private_permission"]
            isOneToOne: false
            referencedRelation: "permissions"
            referencedColumns: ["key"]
          },
        ]
      }
      expense_claim_bills: {
        Row: {
          amount: number
          bill_date: string
          category_id: string
          claim_id: string
          created_at: string
          created_by: string | null
          distance_km: number | null
          file_id: string | null
          id: string
          kind: string
          note: string | null
          organization_id: string
          paid_on: string | null
          paid_to: string
          position: number
          reference: string | null
          source_id: string | null
          travel_from: string | null
          travel_mode_id: string | null
          travel_to: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          bill_date: string
          category_id: string
          claim_id: string
          created_at?: string
          created_by?: string | null
          distance_km?: number | null
          file_id?: string | null
          id?: string
          kind?: string
          note?: string | null
          organization_id: string
          paid_on?: string | null
          paid_to: string
          position: number
          reference?: string | null
          source_id?: string | null
          travel_from?: string | null
          travel_mode_id?: string | null
          travel_to?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          amount?: number
          bill_date?: string
          category_id?: string
          claim_id?: string
          created_at?: string
          created_by?: string | null
          distance_km?: number | null
          file_id?: string | null
          id?: string
          kind?: string
          note?: string | null
          organization_id?: string
          paid_on?: string | null
          paid_to?: string
          position?: number
          reference?: string | null
          source_id?: string | null
          travel_from?: string | null
          travel_mode_id?: string | null
          travel_to?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "expense_claim_bills_organization_id_category_id_kind_fkey"
            columns: ["organization_id", "category_id", "kind"]
            isOneToOne: false
            referencedRelation: "finance_categories"
            referencedColumns: ["organization_id", "id", "kind"]
          },
          {
            foreignKeyName: "expense_claim_bills_organization_id_claim_id_fkey"
            columns: ["organization_id", "claim_id"]
            isOneToOne: false
            referencedRelation: "expense_claims"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "expense_claim_bills_organization_id_file_id_fkey"
            columns: ["organization_id", "file_id"]
            isOneToOne: false
            referencedRelation: "files"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "expense_claim_bills_organization_id_source_id_fkey"
            columns: ["organization_id", "source_id"]
            isOneToOne: false
            referencedRelation: "payment_sources"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "expense_claim_bills_organization_id_travel_mode_id_fkey"
            columns: ["organization_id", "travel_mode_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      expense_claim_steps: {
        Row: {
          amount: number | null
          at: string
          by_user: string | null
          claim_id: string
          id: number
          note: string | null
          organization_id: string
          step: string
        }
        ComputedFields: never
        Insert: {
          amount?: number | null
          at?: string
          by_user?: string | null
          claim_id: string
          id?: never
          note?: string | null
          organization_id: string
          step: string
        }
        Update: {
          amount?: number | null
          at?: string
          by_user?: string | null
          claim_id?: string
          id?: never
          note?: string | null
          organization_id?: string
          step?: string
        }
        Relationships: [
          {
            foreignKeyName: "expense_claim_steps_organization_id_claim_id_fkey"
            columns: ["organization_id", "claim_id"]
            isOneToOne: false
            referencedRelation: "expense_claims"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      expense_claims: {
        Row: {
          approved_by: string | null
          created_at: string
          created_by: string | null
          id: string
          number: string
          organization_id: string
          person_id: string
          program_id: string | null
          purpose: string
          remarks: string | null
          status: string
          submitted_on: string
          supervisor_id: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          approved_by?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          number: string
          organization_id: string
          person_id: string
          program_id?: string | null
          purpose: string
          remarks?: string | null
          status: string
          submitted_on?: string
          supervisor_id?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          approved_by?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          number?: string
          organization_id?: string
          person_id?: string
          program_id?: string | null
          purpose?: string
          remarks?: string | null
          status?: string
          submitted_on?: string
          supervisor_id?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "expense_claims_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expense_claims_organization_id_person_id_fkey"
            columns: ["organization_id", "person_id"]
            isOneToOne: false
            referencedRelation: "organization_members"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "expense_claims_organization_id_program_id_fkey"
            columns: ["organization_id", "program_id"]
            isOneToOne: false
            referencedRelation: "programs"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "expense_claims_organization_id_supervisor_id_fkey"
            columns: ["organization_id", "supervisor_id"]
            isOneToOne: false
            referencedRelation: "organization_members"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      external_programs: {
        Row: {
          branch_id: string
          category_id: string | null
          contribution_cash: number
          contribution_kind: string | null
          created_at: string
          created_by: string | null
          department_id: string | null
          ends_on: string
          file_id: string | null
          follow_up: string | null
          id: string
          location: string | null
          name: string
          organization_id: string
          outcome: string | null
          participants: number | null
          program_id: string | null
          starts_on: string
          trainer: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          branch_id: string
          category_id?: string | null
          contribution_cash?: number
          contribution_kind?: string | null
          created_at?: string
          created_by?: string | null
          department_id?: string | null
          ends_on: string
          file_id?: string | null
          follow_up?: string | null
          id?: string
          location?: string | null
          name: string
          organization_id: string
          outcome?: string | null
          participants?: number | null
          program_id?: string | null
          starts_on: string
          trainer?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          branch_id?: string
          category_id?: string | null
          contribution_cash?: number
          contribution_kind?: string | null
          created_at?: string
          created_by?: string | null
          department_id?: string | null
          ends_on?: string
          file_id?: string | null
          follow_up?: string | null
          id?: string
          location?: string | null
          name?: string
          organization_id?: string
          outcome?: string | null
          participants?: number | null
          program_id?: string | null
          starts_on?: string
          trainer?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "external_programs_organization_id_branch_id_fkey"
            columns: ["organization_id", "branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "external_programs_organization_id_category_id_fkey"
            columns: ["organization_id", "category_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "external_programs_organization_id_department_id_fkey"
            columns: ["organization_id", "department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "external_programs_organization_id_file_id_fkey"
            columns: ["organization_id", "file_id"]
            isOneToOne: false
            referencedRelation: "files"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "external_programs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "external_programs_organization_id_program_id_fkey"
            columns: ["organization_id", "program_id"]
            isOneToOne: false
            referencedRelation: "programs"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      field_report_themes: {
        Row: {
          organization_id: string
          report_id: string
          theme_id: string
        }
        ComputedFields: never
        Insert: {
          organization_id: string
          report_id: string
          theme_id: string
        }
        Update: {
          organization_id?: string
          report_id?: string
          theme_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "field_report_themes_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "field_report_themes_organization_id_report_id_fkey"
            columns: ["organization_id", "report_id"]
            isOneToOne: false
            referencedRelation: "field_reports"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "field_report_themes_organization_id_theme_id_fkey"
            columns: ["organization_id", "theme_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      field_reports: {
        Row: {
          activity_type_id: string
          beneficiaries_count: number | null
          client_key: string
          created_at: string
          created_by: string | null
          event_on: string
          id: string
          organization_id: string
          place_id: string | null
          place_name: string | null
          problem: string | null
          program_id: string
          result: string | null
          taken_by: string | null
          updated_at: string
          updated_by: string | null
          what_happened: string
          who_affected: string | null
        }
        ComputedFields: never
        Insert: {
          activity_type_id: string
          beneficiaries_count?: number | null
          client_key: string
          created_at?: string
          created_by?: string | null
          event_on: string
          id?: string
          organization_id: string
          place_id?: string | null
          place_name?: string | null
          problem?: string | null
          program_id: string
          result?: string | null
          taken_by?: string | null
          updated_at?: string
          updated_by?: string | null
          what_happened: string
          who_affected?: string | null
        }
        Update: {
          activity_type_id?: string
          beneficiaries_count?: number | null
          client_key?: string
          created_at?: string
          created_by?: string | null
          event_on?: string
          id?: string
          organization_id?: string
          place_id?: string | null
          place_name?: string | null
          problem?: string | null
          program_id?: string
          result?: string | null
          taken_by?: string | null
          updated_at?: string
          updated_by?: string | null
          what_happened?: string
          who_affected?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "field_reports_organization_id_activity_type_id_fkey"
            columns: ["organization_id", "activity_type_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "field_reports_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "field_reports_organization_id_place_id_fkey"
            columns: ["organization_id", "place_id"]
            isOneToOne: false
            referencedRelation: "places"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "field_reports_organization_id_program_id_fkey"
            columns: ["organization_id", "program_id"]
            isOneToOne: false
            referencedRelation: "programs"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      files: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          mime: string
          name: string
          organization_id: string
          size_bytes: number
          status: string
          storage_key: string
          updated_at: string
          updated_by: string | null
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          mime: string
          name: string
          organization_id: string
          size_bytes: number
          status?: string
          storage_key: string
          updated_at?: string
          updated_by?: string | null
          uploaded_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          mime?: string
          name?: string
          organization_id?: string
          size_bytes?: number
          status?: string
          storage_key?: string
          updated_at?: string
          updated_by?: string | null
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "files_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "files_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_categories: {
        Row: {
          active: boolean
          created_at: string
          created_by: string | null
          id: string
          kind: string
          label: string
          organization_id: string
          sort: number
          tally_group: string
          tally_ledger: string
          travel: boolean
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          kind: string
          label: string
          organization_id: string
          sort?: number
          tally_group: string
          tally_ledger: string
          travel?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          label?: string
          organization_id?: string
          sort?: number
          tally_group?: string
          tally_ledger?: string
          travel?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "finance_categories_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_entries: {
        Row: {
          amount: number
          category_id: string
          created_at: string
          created_by: string | null
          entry_date: string
          export_id: string | null
          file_id: string | null
          id: string
          kind: string
          narration: string
          organization_id: string
          origin: string
          origin_id: string | null
          party: string
          program_id: string | null
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          source_id: string
          status: string
          updated_at: string
          updated_by: string | null
          voucher: Json | null
          voucher_no: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          category_id: string
          created_at?: string
          created_by?: string | null
          entry_date: string
          export_id?: string | null
          file_id?: string | null
          id?: string
          kind: string
          narration: string
          organization_id: string
          origin?: string
          origin_id?: string | null
          party: string
          program_id?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          source_id: string
          status?: string
          updated_at?: string
          updated_by?: string | null
          voucher?: Json | null
          voucher_no?: string | null
        }
        Update: {
          amount?: number
          category_id?: string
          created_at?: string
          created_by?: string | null
          entry_date?: string
          export_id?: string | null
          file_id?: string | null
          id?: string
          kind?: string
          narration?: string
          organization_id?: string
          origin?: string
          origin_id?: string | null
          party?: string
          program_id?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          source_id?: string
          status?: string
          updated_at?: string
          updated_by?: string | null
          voucher?: Json | null
          voucher_no?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "finance_entries_organization_id_category_id_kind_fkey"
            columns: ["organization_id", "category_id", "kind"]
            isOneToOne: false
            referencedRelation: "finance_categories"
            referencedColumns: ["organization_id", "id", "kind"]
          },
          {
            foreignKeyName: "finance_entries_organization_id_export_id_fkey"
            columns: ["organization_id", "export_id"]
            isOneToOne: false
            referencedRelation: "tally_exports"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "finance_entries_organization_id_file_id_fkey"
            columns: ["organization_id", "file_id"]
            isOneToOne: false
            referencedRelation: "files"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "finance_entries_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_entries_organization_id_program_id_fkey"
            columns: ["organization_id", "program_id"]
            isOneToOne: false
            referencedRelation: "programs"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "finance_entries_organization_id_source_id_fkey"
            columns: ["organization_id", "source_id"]
            isOneToOne: false
            referencedRelation: "payment_sources"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      finance_settings: {
        Row: {
          bill_needed_above: number
          claim_admin_above: number
          claim_supervisor_id: string | null
          created_at: string
          created_by: string | null
          opening_balance: number
          organization_id: string
          tally_company: string
          unusual_above: number
          updated_at: string
          updated_by: string | null
          voucher_prefix: string
        }
        ComputedFields: never
        Insert: {
          bill_needed_above?: number
          claim_admin_above?: number
          claim_supervisor_id?: string | null
          created_at?: string
          created_by?: string | null
          opening_balance?: number
          organization_id: string
          tally_company?: string
          unusual_above?: number
          updated_at?: string
          updated_by?: string | null
          voucher_prefix?: string
        }
        Update: {
          bill_needed_above?: number
          claim_admin_above?: number
          claim_supervisor_id?: string | null
          created_at?: string
          created_by?: string | null
          opening_balance?: number
          organization_id?: string
          tally_company?: string
          unusual_above?: number
          updated_at?: string
          updated_by?: string | null
          voucher_prefix?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_settings_organization_id_claim_supervisor_id_fkey"
            columns: ["organization_id", "claim_supervisor_id"]
            isOneToOne: false
            referencedRelation: "organization_members"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "finance_settings_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      flash_update_reads: {
        Row: {
          organization_id: string
          read_at: string
          update_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          organization_id: string
          read_at?: string
          update_id: string
          user_id?: string
        }
        Update: {
          organization_id?: string
          read_at?: string
          update_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "flash_update_reads_organization_id_update_id_fkey"
            columns: ["organization_id", "update_id"]
            isOneToOne: false
            referencedRelation: "flash_updates"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      flash_updates: {
        Row: {
          active: boolean
          audience: string
          branch_id: string | null
          created_at: string
          created_by: string | null
          department_id: string | null
          description: string
          ends_on: string
          id: string
          name: string
          organization_id: string
          starts_on: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          audience?: string
          branch_id?: string | null
          created_at?: string
          created_by?: string | null
          department_id?: string | null
          description: string
          ends_on: string
          id?: string
          name: string
          organization_id: string
          starts_on: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          active?: boolean
          audience?: string
          branch_id?: string | null
          created_at?: string
          created_by?: string | null
          department_id?: string | null
          description?: string
          ends_on?: string
          id?: string
          name?: string
          organization_id?: string
          starts_on?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "flash_updates_organization_id_branch_id_fkey"
            columns: ["organization_id", "branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "flash_updates_organization_id_department_id_fkey"
            columns: ["organization_id", "department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "flash_updates_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      form_field_types: {
        Row: {
          field_id: string
          organization_id: string
          type_id: string
        }
        ComputedFields: never
        Insert: {
          field_id: string
          organization_id: string
          type_id: string
        }
        Update: {
          field_id?: string
          organization_id?: string
          type_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "form_field_types_organization_id_field_id_fkey"
            columns: ["organization_id", "field_id"]
            isOneToOne: false
            referencedRelation: "form_fields"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "form_field_types_organization_id_type_id_fkey"
            columns: ["organization_id", "type_id"]
            isOneToOne: false
            referencedRelation: "record_types"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      form_fields: {
        Row: {
          active: boolean
          core_column: string | null
          created_at: string
          created_by: string | null
          entity: string
          help: string | null
          id: string
          key: string
          label: string
          label_hi: string | null
          list_id: string | null
          locked: boolean
          max_value: number | null
          min_value: number | null
          organization_id: string
          required: boolean
          searchable: boolean
          section_id: string
          show_in_list: boolean
          sort: number
          type: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          core_column?: string | null
          created_at?: string
          created_by?: string | null
          entity: string
          help?: string | null
          id?: string
          key: string
          label: string
          label_hi?: string | null
          list_id?: string | null
          locked?: boolean
          max_value?: number | null
          min_value?: number | null
          organization_id: string
          required?: boolean
          searchable?: boolean
          section_id: string
          show_in_list?: boolean
          sort?: number
          type: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          active?: boolean
          core_column?: string | null
          created_at?: string
          created_by?: string | null
          entity?: string
          help?: string | null
          id?: string
          key?: string
          label?: string
          label_hi?: string | null
          list_id?: string | null
          locked?: boolean
          max_value?: number | null
          min_value?: number | null
          organization_id?: string
          required?: boolean
          searchable?: boolean
          section_id?: string
          show_in_list?: boolean
          sort?: number
          type?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "form_fields_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "form_fields_organization_id_list_id_fkey"
            columns: ["organization_id", "list_id"]
            isOneToOne: false
            referencedRelation: "lookup_lists"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "form_fields_organization_id_section_id_entity_fkey"
            columns: ["organization_id", "section_id", "entity"]
            isOneToOne: false
            referencedRelation: "form_sections"
            referencedColumns: ["organization_id", "id", "entity"]
          },
        ]
      }
      form_section_types: {
        Row: {
          organization_id: string
          section_id: string
          type_id: string
        }
        ComputedFields: never
        Insert: {
          organization_id: string
          section_id: string
          type_id: string
        }
        Update: {
          organization_id?: string
          section_id?: string
          type_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "form_section_types_organization_id_section_id_fkey"
            columns: ["organization_id", "section_id"]
            isOneToOne: false
            referencedRelation: "form_sections"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "form_section_types_organization_id_type_id_fkey"
            columns: ["organization_id", "type_id"]
            isOneToOne: false
            referencedRelation: "record_types"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      form_sections: {
        Row: {
          active: boolean
          created_at: string
          created_by: string | null
          entity: string
          id: string
          is_private: boolean
          key: string
          name: string
          name_hi: string | null
          organization_id: string
          sort: number
          storage: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          entity: string
          id?: string
          is_private?: boolean
          key: string
          name: string
          name_hi?: string | null
          organization_id: string
          sort?: number
          storage?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          entity?: string
          id?: string
          is_private?: boolean
          key?: string
          name?: string
          name_hi?: string | null
          organization_id?: string
          sort?: number
          storage?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "form_sections_entity_fkey"
            columns: ["entity"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["key"]
          },
          {
            foreignKeyName: "form_sections_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      fundraising_settings: {
        Row: {
          bank_source_id: string | null
          cash_limit: number
          cash_source_id: string | null
          corpus_category_id: string | null
          created_at: string
          created_by: string | null
          foreign_source_id: string | null
          general_category_id: string | null
          grant_category_id: string | null
          organization_id: string
          signatory_name: string | null
          signatory_title: string | null
          tax_note: string
          tax_note_hi: string
          thanks_note: string
          thanks_note_hi: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          bank_source_id?: string | null
          cash_limit?: number
          cash_source_id?: string | null
          corpus_category_id?: string | null
          created_at?: string
          created_by?: string | null
          foreign_source_id?: string | null
          general_category_id?: string | null
          grant_category_id?: string | null
          organization_id: string
          signatory_name?: string | null
          signatory_title?: string | null
          tax_note: string
          tax_note_hi: string
          thanks_note?: string
          thanks_note_hi?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          bank_source_id?: string | null
          cash_limit?: number
          cash_source_id?: string | null
          corpus_category_id?: string | null
          created_at?: string
          created_by?: string | null
          foreign_source_id?: string | null
          general_category_id?: string | null
          grant_category_id?: string | null
          organization_id?: string
          signatory_name?: string | null
          signatory_title?: string | null
          tax_note?: string
          tax_note_hi?: string
          thanks_note?: string
          thanks_note_hi?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fundraising_settings_organization_id_bank_source_id_fkey"
            columns: ["organization_id", "bank_source_id"]
            isOneToOne: false
            referencedRelation: "payment_sources"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "fundraising_settings_organization_id_cash_source_id_fkey"
            columns: ["organization_id", "cash_source_id"]
            isOneToOne: false
            referencedRelation: "payment_sources"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "fundraising_settings_organization_id_corpus_category_id_fkey"
            columns: ["organization_id", "corpus_category_id"]
            isOneToOne: false
            referencedRelation: "finance_categories"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "fundraising_settings_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fundraising_settings_organization_id_foreign_source_id_fkey"
            columns: ["organization_id", "foreign_source_id"]
            isOneToOne: false
            referencedRelation: "payment_sources"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "fundraising_settings_organization_id_general_category_id_fkey"
            columns: ["organization_id", "general_category_id"]
            isOneToOne: false
            referencedRelation: "finance_categories"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "fundraising_settings_organization_id_grant_category_id_fkey"
            columns: ["organization_id", "grant_category_id"]
            isOneToOne: false
            referencedRelation: "finance_categories"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      goal_sheets: {
        Row: {
          beneficiary_id: string
          created_at: string
          created_by: string | null
          ends_on: string
          id: string
          name: string
          organization_id: string
          owner_id: string
          remarks: string | null
          starts_on: string
          status_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          beneficiary_id: string
          created_at?: string
          created_by?: string | null
          ends_on: string
          id?: string
          name: string
          organization_id: string
          owner_id: string
          remarks?: string | null
          starts_on: string
          status_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          beneficiary_id?: string
          created_at?: string
          created_by?: string | null
          ends_on?: string
          id?: string
          name?: string
          organization_id?: string
          owner_id?: string
          remarks?: string | null
          starts_on?: string
          status_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "goal_sheets_organization_id_beneficiary_id_fkey"
            columns: ["organization_id", "beneficiary_id"]
            isOneToOne: false
            referencedRelation: "beneficiaries"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "goal_sheets_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goal_sheets_organization_id_owner_id_fkey"
            columns: ["organization_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "organization_members"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "goal_sheets_organization_id_status_id_fkey"
            columns: ["organization_id", "status_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      goals: {
        Row: {
          achieved: number | null
          baseline: number | null
          created_at: string
          created_by: string | null
          goal: string
          id: string
          measure: string | null
          organization_id: string
          sheet_id: string
          sort: number
          target: number | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          achieved?: number | null
          baseline?: number | null
          created_at?: string
          created_by?: string | null
          goal: string
          id?: string
          measure?: string | null
          organization_id: string
          sheet_id: string
          sort?: number
          target?: number | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          achieved?: number | null
          baseline?: number | null
          created_at?: string
          created_by?: string | null
          goal?: string
          id?: string
          measure?: string | null
          organization_id?: string
          sheet_id?: string
          sort?: number
          target?: number | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "goals_organization_id_sheet_id_fkey"
            columns: ["organization_id", "sheet_id"]
            isOneToOne: false
            referencedRelation: "goal_sheets"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      governance_settings: {
        Row: {
          board_quorum_percent: number
          created_at: string
          created_by: string | null
          fee_category_id: string | null
          general_quorum_percent: number
          min_present: number
          organization_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          board_quorum_percent?: number
          created_at?: string
          created_by?: string | null
          fee_category_id?: string | null
          general_quorum_percent?: number
          min_present?: number
          organization_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          board_quorum_percent?: number
          created_at?: string
          created_by?: string | null
          fee_category_id?: string | null
          general_quorum_percent?: number
          min_present?: number
          organization_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "governance_settings_organization_id_fee_category_id_fkey"
            columns: ["organization_id", "fee_category_id"]
            isOneToOne: false
            referencedRelation: "finance_categories"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "governance_settings_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      holidays: {
        Row: {
          branch_id: string | null
          created_at: string
          created_by: string | null
          day: string
          id: string
          kind: string
          name: string
          name_hi: string | null
          organization_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          branch_id?: string | null
          created_at?: string
          created_by?: string | null
          day: string
          id?: string
          kind?: string
          name: string
          name_hi?: string | null
          organization_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          branch_id?: string | null
          created_at?: string
          created_by?: string | null
          day?: string
          id?: string
          kind?: string
          name?: string
          name_hi?: string | null
          organization_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "holidays_organization_id_branch_id_fkey"
            columns: ["organization_id", "branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "holidays_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      hr_settings: {
        Row: {
          created_at: string
          created_by: string | null
          half_day_unpaid: boolean
          organization_id: string
          salary_category_id: string | null
          updated_at: string
          updated_by: string | null
          weekly_off: number[]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          half_day_unpaid?: boolean
          organization_id: string
          salary_category_id?: string | null
          updated_at?: string
          updated_by?: string | null
          weekly_off?: number[]
        }
        Update: {
          created_at?: string
          created_by?: string | null
          half_day_unpaid?: boolean
          organization_id?: string
          salary_category_id?: string | null
          updated_at?: string
          updated_by?: string | null
          weekly_off?: number[]
        }
        Relationships: [
          {
            foreignKeyName: "hr_settings_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hr_settings_organization_id_salary_category_id_fkey"
            columns: ["organization_id", "salary_category_id"]
            isOneToOne: false
            referencedRelation: "finance_categories"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      import_jobs: {
        Row: {
          column_map: NonNullable<Json>
          created_at: string
          created_by: string | null
          entity: string
          errors: NonNullable<Json>
          file_id: string | null
          id: string
          organization_id: string
          saved_rows: number
          started_by: string | null
          status: string
          total_rows: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          column_map?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          entity: string
          errors?: NonNullable<Json>
          file_id?: string | null
          id?: string
          organization_id: string
          saved_rows?: number
          started_by?: string | null
          status?: string
          total_rows?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          column_map?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          entity?: string
          errors?: NonNullable<Json>
          file_id?: string | null
          id?: string
          organization_id?: string
          saved_rows?: number
          started_by?: string | null
          status?: string
          total_rows?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "import_jobs_entity_fkey"
            columns: ["entity"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["key"]
          },
          {
            foreignKeyName: "import_jobs_organization_id_file_id_fkey"
            columns: ["organization_id", "file_id"]
            isOneToOne: false
            referencedRelation: "files"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "import_jobs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "import_jobs_started_by_fkey"
            columns: ["started_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      in_kind_donations: {
        Row: {
          cancel_reason: string | null
          cancelled_at: string | null
          created_at: string
          created_by: string | null
          description: string | null
          donated_on: string
          donor_id: string
          id: string
          item_id: string
          organization_id: string
          quantity: number
          remarks: string | null
          unit_id: string
          updated_at: string
          updated_by: string | null
          value_inr: number
        }
        ComputedFields: never
        Insert: {
          cancel_reason?: string | null
          cancelled_at?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          donated_on: string
          donor_id: string
          id?: string
          item_id: string
          organization_id: string
          quantity: number
          remarks?: string | null
          unit_id: string
          updated_at?: string
          updated_by?: string | null
          value_inr: number
        }
        Update: {
          cancel_reason?: string | null
          cancelled_at?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          donated_on?: string
          donor_id?: string
          id?: string
          item_id?: string
          organization_id?: string
          quantity?: number
          remarks?: string | null
          unit_id?: string
          updated_at?: string
          updated_by?: string | null
          value_inr?: number
        }
        Relationships: [
          {
            foreignKeyName: "in_kind_donations_organization_id_donor_id_fkey"
            columns: ["organization_id", "donor_id"]
            isOneToOne: false
            referencedRelation: "donors"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "in_kind_donations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "in_kind_donations_organization_id_item_id_fkey"
            columns: ["organization_id", "item_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "in_kind_donations_organization_id_unit_id_fkey"
            columns: ["organization_id", "unit_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      inductions: {
        Row: {
          created_at: string
          created_by: string | null
          done: number[]
          employee_id: string
          finished_at: string | null
          finished_by: string | null
          organization_id: string
          policies: string[]
          policies_on: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          done?: number[]
          employee_id: string
          finished_at?: string | null
          finished_by?: string | null
          organization_id: string
          policies?: string[]
          policies_on?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          done?: number[]
          employee_id?: string
          finished_at?: string | null
          finished_by?: string | null
          organization_id?: string
          policies?: string[]
          policies_on?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inductions_organization_id_employee_id_fkey"
            columns: ["organization_id", "employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "inductions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      invitations: {
        Row: {
          accepted_at: string | null
          all_branches: boolean
          branch_ids: string[]
          cancelled_at: string | null
          created_at: string
          created_by: string | null
          department_id: string | null
          email: string
          employee_id: string | null
          expires_at: string
          id: string
          main_branch_id: string | null
          modules: string[]
          organization_id: string
          role_id: string
          token_hash: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          all_branches?: boolean
          branch_ids?: string[]
          cancelled_at?: string | null
          created_at?: string
          created_by?: string | null
          department_id?: string | null
          email: string
          employee_id?: string | null
          expires_at?: string
          id?: string
          main_branch_id?: string | null
          modules?: string[]
          organization_id: string
          role_id: string
          token_hash: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          accepted_at?: string | null
          all_branches?: boolean
          branch_ids?: string[]
          cancelled_at?: string | null
          created_at?: string
          created_by?: string | null
          department_id?: string | null
          email?: string
          employee_id?: string | null
          expires_at?: string
          id?: string
          main_branch_id?: string | null
          modules?: string[]
          organization_id?: string
          role_id?: string
          token_hash?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "invitations_organization_id_department_id_fkey"
            columns: ["organization_id", "department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "invitations_organization_id_employee_id_fkey"
            columns: ["organization_id", "employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "invitations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invitations_organization_id_main_branch_id_fkey"
            columns: ["organization_id", "main_branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "invitations_organization_id_role_id_fkey"
            columns: ["organization_id", "role_id"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      job_opportunities: {
        Row: {
          code: string
          coordinator_id: string
          created_at: string
          created_by: string | null
          description: string | null
          disability: string | null
          gender_id: string | null
          id: string
          interview_location: string | null
          location: string
          min_age: number | null
          min_education_id: string | null
          min_experience: number | null
          name: string
          needs_motorcycle: boolean
          organization_id: string
          pay: string | null
          positions: number
          recruiter_id: string
          remarks: string | null
          role: string
          sector_id: string
          spoc_email: string
          spoc_name: string
          spoc_phone: string
          starts_on: string
          status_id: string
          updated_at: string
          updated_by: string | null
          valid_till: string
        }
        ComputedFields: never
        Insert: {
          code: string
          coordinator_id: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          disability?: string | null
          gender_id?: string | null
          id?: string
          interview_location?: string | null
          location: string
          min_age?: number | null
          min_education_id?: string | null
          min_experience?: number | null
          name: string
          needs_motorcycle?: boolean
          organization_id: string
          pay?: string | null
          positions: number
          recruiter_id: string
          remarks?: string | null
          role: string
          sector_id: string
          spoc_email: string
          spoc_name: string
          spoc_phone: string
          starts_on: string
          status_id: string
          updated_at?: string
          updated_by?: string | null
          valid_till: string
        }
        Update: {
          code?: string
          coordinator_id?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          disability?: string | null
          gender_id?: string | null
          id?: string
          interview_location?: string | null
          location?: string
          min_age?: number | null
          min_education_id?: string | null
          min_experience?: number | null
          name?: string
          needs_motorcycle?: boolean
          organization_id?: string
          pay?: string | null
          positions?: number
          recruiter_id?: string
          remarks?: string | null
          role?: string
          sector_id?: string
          spoc_email?: string
          spoc_name?: string
          spoc_phone?: string
          starts_on?: string
          status_id?: string
          updated_at?: string
          updated_by?: string | null
          valid_till?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_opportunities_organization_id_coordinator_id_fkey"
            columns: ["organization_id", "coordinator_id"]
            isOneToOne: false
            referencedRelation: "organization_members"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "job_opportunities_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_opportunities_organization_id_gender_id_fkey"
            columns: ["organization_id", "gender_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "job_opportunities_organization_id_min_education_id_fkey"
            columns: ["organization_id", "min_education_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "job_opportunities_organization_id_recruiter_id_fkey"
            columns: ["organization_id", "recruiter_id"]
            isOneToOne: false
            referencedRelation: "recruiters"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "job_opportunities_organization_id_sector_id_fkey"
            columns: ["organization_id", "sector_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "job_opportunities_organization_id_status_id_fkey"
            columns: ["organization_id", "status_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      job_opportunity_skills: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          level_id: string
          opportunity_id: string
          organization_id: string
          skill_id: string
          skill_type_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          level_id: string
          opportunity_id: string
          organization_id: string
          skill_id: string
          skill_type_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          level_id?: string
          opportunity_id?: string
          organization_id?: string
          skill_id?: string
          skill_type_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "job_opportunity_skills_organization_id_level_id_fkey"
            columns: ["organization_id", "level_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "job_opportunity_skills_organization_id_opportunity_id_fkey"
            columns: ["organization_id", "opportunity_id"]
            isOneToOne: false
            referencedRelation: "job_opportunities"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "job_opportunity_skills_organization_id_skill_id_fkey"
            columns: ["organization_id", "skill_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "job_opportunity_skills_organization_id_skill_type_id_fkey"
            columns: ["organization_id", "skill_type_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      leave_requests: {
        Row: {
          created_at: string
          created_by: string | null
          days: number
          decided_at: string | null
          decided_by: string | null
          decision_note: string | null
          employee_id: string
          ends_on: string
          half_day: boolean
          id: string
          organization_id: string
          reason: string | null
          starts_on: string
          status: string
          type_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          days?: number
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          employee_id: string
          ends_on: string
          half_day?: boolean
          id?: string
          organization_id: string
          reason?: string | null
          starts_on: string
          status?: string
          type_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          days?: number
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          employee_id?: string
          ends_on?: string
          half_day?: boolean
          id?: string
          organization_id?: string
          reason?: string | null
          starts_on?: string
          status?: string
          type_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "leave_requests_organization_id_employee_id_fkey"
            columns: ["organization_id", "employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "leave_requests_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leave_requests_organization_id_type_id_fkey"
            columns: ["organization_id", "type_id"]
            isOneToOne: false
            referencedRelation: "leave_types"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      leave_types: {
        Row: {
          active: boolean
          counts_every_day: boolean
          created_at: string
          created_by: string | null
          days_per_year: number | null
          id: string
          name: string
          name_hi: string | null
          organization_id: string
          paid: boolean
          sort: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          counts_every_day?: boolean
          created_at?: string
          created_by?: string | null
          days_per_year?: number | null
          id?: string
          name: string
          name_hi?: string | null
          organization_id: string
          paid?: boolean
          sort?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          active?: boolean
          counts_every_day?: boolean
          created_at?: string
          created_by?: string | null
          days_per_year?: number | null
          id?: string
          name?: string
          name_hi?: string | null
          organization_id?: string
          paid?: boolean
          sort?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "leave_types_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      lookup_lists: {
        Row: {
          behaviours: string[]
          created_at: string
          created_by: string | null
          id: string
          is_system: boolean
          key: string
          name: string
          name_hi: string | null
          organization_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          behaviours?: string[]
          created_at?: string
          created_by?: string | null
          id?: string
          is_system?: boolean
          key: string
          name: string
          name_hi?: string | null
          organization_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          behaviours?: string[]
          created_at?: string
          created_by?: string | null
          id?: string
          is_system?: boolean
          key?: string
          name?: string
          name_hi?: string | null
          organization_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lookup_lists_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      lookup_values: {
        Row: {
          active: boolean
          behaviour: string | null
          code: string | null
          color: string | null
          created_at: string
          created_by: string | null
          id: string
          key: string
          label: string
          label_hi: string | null
          list_id: string
          organization_id: string
          parent_id: string | null
          sort: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          behaviour?: string | null
          code?: string | null
          color?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          key: string
          label: string
          label_hi?: string | null
          list_id: string
          organization_id: string
          parent_id?: string | null
          sort?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          active?: boolean
          behaviour?: string | null
          code?: string | null
          color?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          key?: string
          label?: string
          label_hi?: string | null
          list_id?: string
          organization_id?: string
          parent_id?: string | null
          sort?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lookup_values_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lookup_values_organization_id_list_id_fkey"
            columns: ["organization_id", "list_id"]
            isOneToOne: false
            referencedRelation: "lookup_lists"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "lookup_values_organization_id_parent_id_fkey"
            columns: ["organization_id", "parent_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      meeting_attendees: {
        Row: {
          association_member_id: string | null
          board_member_id: string | null
          id: string
          meeting_id: string
          organization_id: string
        }
        ComputedFields: never
        Insert: {
          association_member_id?: string | null
          board_member_id?: string | null
          id?: string
          meeting_id: string
          organization_id: string
        }
        Update: {
          association_member_id?: string | null
          board_member_id?: string | null
          id?: string
          meeting_id?: string
          organization_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "meeting_attendees_organization_id_association_member_id_fkey"
            columns: ["organization_id", "association_member_id"]
            isOneToOne: false
            referencedRelation: "association_members"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "meeting_attendees_organization_id_board_member_id_fkey"
            columns: ["organization_id", "board_member_id"]
            isOneToOne: false
            referencedRelation: "board_members"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "meeting_attendees_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meeting_attendees_organization_id_meeting_id_fkey"
            columns: ["organization_id", "meeting_id"]
            isOneToOne: false
            referencedRelation: "meetings"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      meetings: {
        Row: {
          agenda: string[]
          chair_id: string | null
          created_at: string
          created_by: string | null
          held_as: string
          id: string
          meets_on: string
          minutes: string | null
          note: string | null
          notice_count: number | null
          notice_sent_at: string | null
          organization_id: string
          secretary_id: string | null
          signed_at: string | null
          signed_by: string | null
          signed_facts: Json | null
          starts_at: string
          status: string
          title: string
          type_id: string
          updated_at: string
          updated_by: string | null
          venue: string
        }
        ComputedFields: never
        Insert: {
          agenda: string[]
          chair_id?: string | null
          created_at?: string
          created_by?: string | null
          held_as?: string
          id?: string
          meets_on: string
          minutes?: string | null
          note?: string | null
          notice_count?: number | null
          notice_sent_at?: string | null
          organization_id: string
          secretary_id?: string | null
          signed_at?: string | null
          signed_by?: string | null
          signed_facts?: Json | null
          starts_at: string
          status?: string
          title: string
          type_id: string
          updated_at?: string
          updated_by?: string | null
          venue: string
        }
        Update: {
          agenda?: string[]
          chair_id?: string | null
          created_at?: string
          created_by?: string | null
          held_as?: string
          id?: string
          meets_on?: string
          minutes?: string | null
          note?: string | null
          notice_count?: number | null
          notice_sent_at?: string | null
          organization_id?: string
          secretary_id?: string | null
          signed_at?: string | null
          signed_by?: string | null
          signed_facts?: Json | null
          starts_at?: string
          status?: string
          title?: string
          type_id?: string
          updated_at?: string
          updated_by?: string | null
          venue?: string
        }
        Relationships: [
          {
            foreignKeyName: "meetings_organization_id_chair_id_fkey"
            columns: ["organization_id", "chair_id"]
            isOneToOne: false
            referencedRelation: "board_members"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "meetings_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meetings_organization_id_secretary_id_fkey"
            columns: ["organization_id", "secretary_id"]
            isOneToOne: false
            referencedRelation: "board_members"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "meetings_organization_id_type_id_fkey"
            columns: ["organization_id", "type_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      member_branches: {
        Row: {
          branch_id: string
          member_id: string
          organization_id: string
        }
        ComputedFields: never
        Insert: {
          branch_id: string
          member_id: string
          organization_id: string
        }
        Update: {
          branch_id?: string
          member_id?: string
          organization_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_branches_organization_id_branch_id_fkey"
            columns: ["organization_id", "branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "member_branches_organization_id_member_id_fkey"
            columns: ["organization_id", "member_id"]
            isOneToOne: false
            referencedRelation: "organization_members"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      member_modules: {
        Row: {
          member_id: string
          module: string
          organization_id: string
        }
        ComputedFields: never
        Insert: {
          member_id: string
          module: string
          organization_id: string
        }
        Update: {
          member_id?: string
          module?: string
          organization_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_modules_organization_id_member_id_fkey"
            columns: ["organization_id", "member_id"]
            isOneToOne: false
            referencedRelation: "organization_members"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "member_modules_organization_id_module_fkey"
            columns: ["organization_id", "module"]
            isOneToOne: false
            referencedRelation: "organization_modules"
            referencedColumns: ["organization_id", "module"]
          },
        ]
      }
      membership_payments: {
        Row: {
          amount: number
          created_at: string
          created_by: string | null
          id: string
          member_id: string
          organization_id: string
          paid_on: string
          reference: string | null
          source_id: string | null
          updated_at: string
          updated_by: string | null
          year_start: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          created_by?: string | null
          id?: string
          member_id: string
          organization_id: string
          paid_on: string
          reference?: string | null
          source_id?: string | null
          updated_at?: string
          updated_by?: string | null
          year_start: string
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string | null
          id?: string
          member_id?: string
          organization_id?: string
          paid_on?: string
          reference?: string | null
          source_id?: string | null
          updated_at?: string
          updated_by?: string | null
          year_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "membership_payments_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "membership_payments_organization_id_member_id_fkey"
            columns: ["organization_id", "member_id"]
            isOneToOne: false
            referencedRelation: "association_members"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "membership_payments_organization_id_source_id_fkey"
            columns: ["organization_id", "source_id"]
            isOneToOne: false
            referencedRelation: "payment_sources"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      modules: {
        Row: {
          key: string
          name: string
          sort: number
        }
        ComputedFields: never
        Insert: {
          key: string
          name: string
          sort: number
        }
        Update: {
          key?: string
          name?: string
          sort?: number
        }
        Relationships: []
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          emailed_at: string | null
          id: string
          link: string | null
          organization_id: string
          read_at: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          emailed_at?: string | null
          id?: string
          link?: string | null
          organization_id: string
          read_at?: string | null
          title: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          emailed_at?: string | null
          id?: string
          link?: string | null
          organization_id?: string
          read_at?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      number_series: {
        Row: {
          created_at: string
          created_by: string | null
          digits: number
          key: string
          name: string
          next_value: number
          organization_id: string
          pattern: string
          period: string | null
          restart_yearly: boolean
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          digits?: number
          key: string
          name: string
          next_value?: number
          organization_id: string
          pattern: string
          period?: string | null
          restart_yearly?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          digits?: number
          key?: string
          name?: string
          next_value?: number
          organization_id?: string
          pattern?: string
          period?: string | null
          restart_yearly?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "number_series_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_details: {
        Row: {
          about: string | null
          address_1: string | null
          address_2: string | null
          address_3: string | null
          city: string | null
          contact_person: string | null
          country: string
          created_at: string
          created_by: string | null
          district: string | null
          email: string | null
          fax: string | null
          fcra_details: string | null
          financial_year_start_month: number
          head_name: string | null
          mission: string | null
          organization_id: string
          pan: string | null
          phone: string | null
          pin_code: string | null
          reg_80g_details: string | null
          reg_80g_number: string | null
          reg_80g_valid_until: string | null
          state: string | null
          updated_at: string
          updated_by: string | null
          website: string | null
        }
        ComputedFields: never
        Insert: {
          about?: string | null
          address_1?: string | null
          address_2?: string | null
          address_3?: string | null
          city?: string | null
          contact_person?: string | null
          country?: string
          created_at?: string
          created_by?: string | null
          district?: string | null
          email?: string | null
          fax?: string | null
          fcra_details?: string | null
          financial_year_start_month?: number
          head_name?: string | null
          mission?: string | null
          organization_id: string
          pan?: string | null
          phone?: string | null
          pin_code?: string | null
          reg_80g_details?: string | null
          reg_80g_number?: string | null
          reg_80g_valid_until?: string | null
          state?: string | null
          updated_at?: string
          updated_by?: string | null
          website?: string | null
        }
        Update: {
          about?: string | null
          address_1?: string | null
          address_2?: string | null
          address_3?: string | null
          city?: string | null
          contact_person?: string | null
          country?: string
          created_at?: string
          created_by?: string | null
          district?: string | null
          email?: string | null
          fax?: string | null
          fcra_details?: string | null
          financial_year_start_month?: number
          head_name?: string | null
          mission?: string | null
          organization_id?: string
          pan?: string | null
          phone?: string | null
          pin_code?: string | null
          reg_80g_details?: string | null
          reg_80g_number?: string | null
          reg_80g_valid_until?: string | null
          state?: string | null
          updated_at?: string
          updated_by?: string | null
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "organization_details_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_members: {
        Row: {
          all_branches: boolean
          created_at: string
          created_by: string | null
          department_id: string | null
          id: string
          main_branch_id: string | null
          organization_id: string
          role_id: string
          status: string
          updated_at: string
          updated_by: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          all_branches?: boolean
          created_at?: string
          created_by?: string | null
          department_id?: string | null
          id?: string
          main_branch_id?: string | null
          organization_id: string
          role_id: string
          status?: string
          updated_at?: string
          updated_by?: string | null
          user_id: string
        }
        Update: {
          all_branches?: boolean
          created_at?: string
          created_by?: string | null
          department_id?: string | null
          id?: string
          main_branch_id?: string | null
          organization_id?: string
          role_id?: string
          status?: string
          updated_at?: string
          updated_by?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_members_organization_id_department_id_fkey"
            columns: ["organization_id", "department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "organization_members_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organization_members_organization_id_main_branch_id_fkey"
            columns: ["organization_id", "main_branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "organization_members_organization_id_role_id_fkey"
            columns: ["organization_id", "role_id"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "organization_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_modules: {
        Row: {
          module: string
          organization_id: string
        }
        ComputedFields: never
        Insert: {
          module: string
          organization_id: string
        }
        Update: {
          module?: string
          organization_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_modules_module_fkey"
            columns: ["module"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["key"]
          },
          {
            foreignKeyName: "organization_modules_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          name: string
          short_name: string
          slug: string
          status: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          short_name: string
          slug: string
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          short_name?: string
          slug?: string
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      payment_sources: {
        Row: {
          active: boolean
          created_at: string
          created_by: string | null
          id: string
          label: string
          organization_id: string
          sort: number
          tally_group: string
          tally_ledger: string
          updated_at: string
          updated_by: string | null
          voucher_type: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          label: string
          organization_id: string
          sort?: number
          tally_group: string
          tally_ledger: string
          updated_at?: string
          updated_by?: string | null
          voucher_type?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          label?: string
          organization_id?: string
          sort?: number
          tally_group?: string
          tally_ledger?: string
          updated_at?: string
          updated_by?: string | null
          voucher_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_sources_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      payroll_lines: {
        Row: {
          addition: number
          adjust_note: string | null
          basic: number
          created_at: string
          created_by: string | null
          days: number
          deduction: number
          employee_id: string
          esi: number
          esi_employer: number
          esi_wages: number
          facts: NonNullable<Json>
          gross: number
          hra: number
          id: string
          month: string
          net: number
          organization_id: string
          other_allowance: number
          pf: number
          pf_employer: number
          pf_wages: number
          professional_tax: number
          run_id: string
          sent_at: string | null
          tds: number
          unpaid_days: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          addition?: number
          adjust_note?: string | null
          basic: number
          created_at?: string
          created_by?: string | null
          days: number
          deduction?: number
          employee_id: string
          esi: number
          esi_employer: number
          esi_wages: number
          facts: NonNullable<Json>
          gross: number
          hra: number
          id?: string
          month: string
          net?: never
          organization_id: string
          other_allowance: number
          pf: number
          pf_employer: number
          pf_wages: number
          professional_tax: number
          run_id: string
          sent_at?: string | null
          tds: number
          unpaid_days: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          addition?: number
          adjust_note?: string | null
          basic?: number
          created_at?: string
          created_by?: string | null
          days?: number
          deduction?: number
          employee_id?: string
          esi?: number
          esi_employer?: number
          esi_wages?: number
          facts?: NonNullable<Json>
          gross?: number
          hra?: number
          id?: string
          month?: string
          net?: never
          organization_id?: string
          other_allowance?: number
          pf?: number
          pf_employer?: number
          pf_wages?: number
          professional_tax?: number
          run_id?: string
          sent_at?: string | null
          tds?: number
          unpaid_days?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payroll_lines_organization_id_employee_id_fkey"
            columns: ["organization_id", "employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "payroll_lines_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payroll_lines_organization_id_run_id_fkey"
            columns: ["organization_id", "run_id"]
            isOneToOne: false
            referencedRelation: "payroll_runs"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      payroll_rates: {
        Row: {
          created_at: string
          created_by: string | null
          esi_employee: number
          esi_employer: number
          esi_limit: number
          excluded_max: number
          id: string
          organization_id: string
          other_counts: boolean
          pf_ceiling: number
          pf_employee: number
          pf_employer: number
          starts_on: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          esi_employee: number
          esi_employer: number
          esi_limit: number
          excluded_max?: number
          id?: string
          organization_id: string
          other_counts?: boolean
          pf_ceiling: number
          pf_employee: number
          pf_employer: number
          starts_on: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          esi_employee?: number
          esi_employer?: number
          esi_limit?: number
          excluded_max?: number
          id?: string
          organization_id?: string
          other_counts?: boolean
          pf_ceiling?: number
          pf_employee?: number
          pf_employer?: number
          starts_on?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payroll_rates_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      payroll_runs: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          created_by: string | null
          id: string
          month: string
          organization_id: string
          paid_by: string | null
          paid_on: string | null
          prepared_at: string | null
          prepared_by: string | null
          reference: string | null
          reopen_reason: string | null
          source_id: string | null
          status: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          month: string
          organization_id: string
          paid_by?: string | null
          paid_on?: string | null
          prepared_at?: string | null
          prepared_by?: string | null
          reference?: string | null
          reopen_reason?: string | null
          source_id?: string | null
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          month?: string
          organization_id?: string
          paid_by?: string | null
          paid_on?: string | null
          prepared_at?: string | null
          prepared_by?: string | null
          reference?: string | null
          reopen_reason?: string | null
          source_id?: string | null
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payroll_runs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payroll_runs_organization_id_source_id_fkey"
            columns: ["organization_id", "source_id"]
            isOneToOne: false
            referencedRelation: "payment_sources"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      permissions: {
        Row: {
          key: string
          module: string
          name: string
          sort: number
        }
        ComputedFields: never
        Insert: {
          key: string
          module: string
          name: string
          sort?: number
        }
        Update: {
          key?: string
          module?: string
          name?: string
          sort?: number
        }
        Relationships: [
          {
            foreignKeyName: "permissions_module_fkey"
            columns: ["module"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["key"]
          },
        ]
      }
      photo_people: {
        Row: {
          beneficiary_id: string
          created_at: string
          created_by: string | null
          organization_id: string
          photo_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          beneficiary_id: string
          created_at?: string
          created_by?: string | null
          organization_id: string
          photo_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          beneficiary_id?: string
          created_at?: string
          created_by?: string | null
          organization_id?: string
          photo_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "photo_people_organization_id_beneficiary_id_fkey"
            columns: ["organization_id", "beneficiary_id"]
            isOneToOne: false
            referencedRelation: "beneficiaries"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "photo_people_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "photo_people_organization_id_photo_id_fkey"
            columns: ["organization_id", "photo_id"]
            isOneToOne: false
            referencedRelation: "photos"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      photos: {
        Row: {
          children: boolean
          client_key: string
          consent: string
          created_at: string
          created_by: string | null
          file_id: string | null
          hash: string | null
          home_since: string | null
          home_title: string | null
          id: string
          note: string | null
          organization_id: string
          rating: number | null
          reject_reason: string | null
          report_id: string
          reviewed_at: string | null
          reviewed_by: string | null
          size_bytes: number
          status: string
          thumb_file_id: string | null
          trashed_at: string | null
          updated_at: string
          updated_by: string | null
          usable: boolean
        }
        ComputedFields: never
        Insert: {
          children: boolean
          client_key: string
          consent: string
          created_at?: string
          created_by?: string | null
          file_id?: string | null
          hash?: string | null
          home_since?: string | null
          home_title?: string | null
          id?: string
          note?: string | null
          organization_id: string
          rating?: number | null
          reject_reason?: string | null
          report_id: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          size_bytes?: number
          status?: string
          thumb_file_id?: string | null
          trashed_at?: string | null
          updated_at?: string
          updated_by?: string | null
          usable?: never
        }
        Update: {
          children?: boolean
          client_key?: string
          consent?: string
          created_at?: string
          created_by?: string | null
          file_id?: string | null
          hash?: string | null
          home_since?: string | null
          home_title?: string | null
          id?: string
          note?: string | null
          organization_id?: string
          rating?: number | null
          reject_reason?: string | null
          report_id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          size_bytes?: number
          status?: string
          thumb_file_id?: string | null
          trashed_at?: string | null
          updated_at?: string
          updated_by?: string | null
          usable?: never
        }
        Relationships: [
          {
            foreignKeyName: "photos_organization_id_file_id_fkey"
            columns: ["organization_id", "file_id"]
            isOneToOne: false
            referencedRelation: "files"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "photos_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "photos_organization_id_report_id_fkey"
            columns: ["organization_id", "report_id"]
            isOneToOne: false
            referencedRelation: "field_reports"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "photos_organization_id_thumb_file_id_fkey"
            columns: ["organization_id", "thumb_file_id"]
            isOneToOne: false
            referencedRelation: "files"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      placements: {
        Row: {
          beneficiary_id: string
          created_at: string
          created_by: string | null
          id: string
          note: string | null
          offer_id: string | null
          opportunity_id: string
          organization_id: string
          placed_on: string | null
          salary: number | null
          selection_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          beneficiary_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          note?: string | null
          offer_id?: string | null
          opportunity_id: string
          organization_id: string
          placed_on?: string | null
          salary?: number | null
          selection_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          beneficiary_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          note?: string | null
          offer_id?: string | null
          opportunity_id?: string
          organization_id?: string
          placed_on?: string | null
          salary?: number | null
          selection_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "placements_organization_id_beneficiary_id_fkey"
            columns: ["organization_id", "beneficiary_id"]
            isOneToOne: false
            referencedRelation: "beneficiaries"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "placements_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "placements_organization_id_offer_id_fkey"
            columns: ["organization_id", "offer_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "placements_organization_id_opportunity_id_fkey"
            columns: ["organization_id", "opportunity_id"]
            isOneToOne: false
            referencedRelation: "job_opportunities"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "placements_organization_id_selection_id_fkey"
            columns: ["organization_id", "selection_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      places: {
        Row: {
          active: boolean
          code: string | null
          created_at: string
          created_by: string | null
          id: string
          level: string
          name: string
          name_hi: string | null
          organization_id: string
          parent_id: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          code?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          level: string
          name: string
          name_hi?: string | null
          organization_id: string
          parent_id?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          active?: boolean
          code?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          level?: string
          name?: string
          name_hi?: string | null
          organization_id?: string
          parent_id?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "places_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "places_organization_id_parent_id_fkey"
            columns: ["organization_id", "parent_id"]
            isOneToOne: false
            referencedRelation: "places"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      policies: {
        Row: {
          active: boolean
          applies_to: string
          approved_by: string | null
          approved_on: string | null
          category_id: string
          collect_declarations: boolean
          created_at: string
          created_by: string | null
          file_id: string | null
          id: string
          organization_id: string
          review_on: string
          summary: string | null
          title: string
          updated_at: string
          updated_by: string | null
          version: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          applies_to?: string
          approved_by?: string | null
          approved_on?: string | null
          category_id: string
          collect_declarations?: boolean
          created_at?: string
          created_by?: string | null
          file_id?: string | null
          id?: string
          organization_id: string
          review_on: string
          summary?: string | null
          title: string
          updated_at?: string
          updated_by?: string | null
          version: string
        }
        Update: {
          active?: boolean
          applies_to?: string
          approved_by?: string | null
          approved_on?: string | null
          category_id?: string
          collect_declarations?: boolean
          created_at?: string
          created_by?: string | null
          file_id?: string | null
          id?: string
          organization_id?: string
          review_on?: string
          summary?: string | null
          title?: string
          updated_at?: string
          updated_by?: string | null
          version?: string
        }
        Relationships: [
          {
            foreignKeyName: "policies_organization_id_approved_by_fkey"
            columns: ["organization_id", "approved_by"]
            isOneToOne: false
            referencedRelation: "board_members"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "policies_organization_id_category_id_fkey"
            columns: ["organization_id", "category_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "policies_organization_id_file_id_fkey"
            columns: ["organization_id", "file_id"]
            isOneToOne: false
            referencedRelation: "files"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "policies_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      policy_acceptances: {
        Row: {
          accepted_on: string
          board_member_id: string | null
          created_at: string
          created_by: string | null
          id: string
          member_id: string | null
          organization_id: string
          policy_id: string
          updated_at: string
          updated_by: string | null
          version: string
        }
        ComputedFields: never
        Insert: {
          accepted_on?: string
          board_member_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          member_id?: string | null
          organization_id: string
          policy_id: string
          updated_at?: string
          updated_by?: string | null
          version: string
        }
        Update: {
          accepted_on?: string
          board_member_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          member_id?: string | null
          organization_id?: string
          policy_id?: string
          updated_at?: string
          updated_by?: string | null
          version?: string
        }
        Relationships: [
          {
            foreignKeyName: "policy_acceptances_organization_id_board_member_id_fkey"
            columns: ["organization_id", "board_member_id"]
            isOneToOne: false
            referencedRelation: "board_members"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "policy_acceptances_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "policy_acceptances_organization_id_member_id_fkey"
            columns: ["organization_id", "member_id"]
            isOneToOne: false
            referencedRelation: "organization_members"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "policy_acceptances_organization_id_policy_id_fkey"
            columns: ["organization_id", "policy_id"]
            isOneToOne: false
            referencedRelation: "policies"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          created_by: string | null
          full_name: string
          id: string
          locale: string
          must_change_password: boolean
          phone: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          full_name: string
          id: string
          locale?: string
          must_change_password?: boolean
          phone?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          full_name?: string
          id?: string
          locale?: string
          must_change_password?: boolean
          phone?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      program_budget_heads: {
        Row: {
          amount: number
          category_id: string
          created_at: string
          created_by: string | null
          id: string
          kind: string
          organization_id: string
          program_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          category_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          organization_id: string
          program_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          amount?: number
          category_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          organization_id?: string
          program_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "program_budget_heads_organization_id_category_id_kind_fkey"
            columns: ["organization_id", "category_id", "kind"]
            isOneToOne: false
            referencedRelation: "finance_categories"
            referencedColumns: ["organization_id", "id", "kind"]
          },
          {
            foreignKeyName: "program_budget_heads_organization_id_program_id_fkey"
            columns: ["organization_id", "program_id"]
            isOneToOne: false
            referencedRelation: "programs"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      programs: {
        Row: {
          branch_id: string
          created_at: string
          created_by: string | null
          description: string | null
          donor_id: string | null
          ends_on: string | null
          funder: string | null
          id: string
          manager_id: string
          name: string
          organization_id: string
          sanctioned_amount: number
          starts_on: string
          status_id: string
          target_beneficiaries: number | null
          theme_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          branch_id: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          donor_id?: string | null
          ends_on?: string | null
          funder?: string | null
          id?: string
          manager_id: string
          name: string
          organization_id: string
          sanctioned_amount?: number
          starts_on: string
          status_id: string
          target_beneficiaries?: number | null
          theme_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          branch_id?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          donor_id?: string | null
          ends_on?: string | null
          funder?: string | null
          id?: string
          manager_id?: string
          name?: string
          organization_id?: string
          sanctioned_amount?: number
          starts_on?: string
          status_id?: string
          target_beneficiaries?: number | null
          theme_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "programs_organization_id_branch_id_fkey"
            columns: ["organization_id", "branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "programs_organization_id_donor_id_fkey"
            columns: ["organization_id", "donor_id"]
            isOneToOne: false
            referencedRelation: "donors"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "programs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "programs_organization_id_manager_id_fkey"
            columns: ["organization_id", "manager_id"]
            isOneToOne: false
            referencedRelation: "organization_members"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "programs_organization_id_status_id_fkey"
            columns: ["organization_id", "status_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "programs_organization_id_theme_id_fkey"
            columns: ["organization_id", "theme_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      readiness_items: {
        Row: {
          active: boolean
          answer: string | null
          auto_key: string | null
          created_at: string
          created_by: string | null
          id: string
          label: string
          label_hi: string | null
          must_have: boolean
          note: string | null
          organization_id: string
          section: string
          sort: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          answer?: string | null
          auto_key?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          label: string
          label_hi?: string | null
          must_have?: boolean
          note?: string | null
          organization_id: string
          section: string
          sort?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          active?: boolean
          answer?: string | null
          auto_key?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          label?: string
          label_hi?: string | null
          must_have?: boolean
          note?: string | null
          organization_id?: string
          section?: string
          sort?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "readiness_items_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      record_types: {
        Row: {
          active: boolean
          counts_as: string
          created_at: string
          created_by: string | null
          entity: string
          id: string
          key: string
          name: string
          name_hi: string | null
          organization_id: string
          sort: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          counts_as?: string
          created_at?: string
          created_by?: string | null
          entity: string
          id?: string
          key: string
          name: string
          name_hi?: string | null
          organization_id: string
          sort?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          active?: boolean
          counts_as?: string
          created_at?: string
          created_by?: string | null
          entity?: string
          id?: string
          key?: string
          name?: string
          name_hi?: string | null
          organization_id?: string
          sort?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "record_types_entity_fkey"
            columns: ["entity"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["key"]
          },
          {
            foreignKeyName: "record_types_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      recruiters: {
        Row: {
          active: boolean
          address_1: string | null
          address_2: string | null
          city: string | null
          code: string
          contact_name: string
          created_at: string
          created_by: string | null
          designation: string | null
          district: string | null
          email: string
          id: string
          last_contact_on: string | null
          name: string
          organization_id: string
          phone: string | null
          pin_code: string | null
          sector_id: string
          stage_id: string
          state: string | null
          updated_at: string
          updated_by: string | null
          website: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          address_1?: string | null
          address_2?: string | null
          city?: string | null
          code: string
          contact_name: string
          created_at?: string
          created_by?: string | null
          designation?: string | null
          district?: string | null
          email: string
          id?: string
          last_contact_on?: string | null
          name: string
          organization_id: string
          phone?: string | null
          pin_code?: string | null
          sector_id: string
          stage_id: string
          state?: string | null
          updated_at?: string
          updated_by?: string | null
          website?: string | null
        }
        Update: {
          active?: boolean
          address_1?: string | null
          address_2?: string | null
          city?: string | null
          code?: string
          contact_name?: string
          created_at?: string
          created_by?: string | null
          designation?: string | null
          district?: string | null
          email?: string
          id?: string
          last_contact_on?: string | null
          name?: string
          organization_id?: string
          phone?: string | null
          pin_code?: string | null
          sector_id?: string
          stage_id?: string
          state?: string | null
          updated_at?: string
          updated_by?: string | null
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "recruiters_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recruiters_organization_id_sector_id_fkey"
            columns: ["organization_id", "sector_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "recruiters_organization_id_stage_id_fkey"
            columns: ["organization_id", "stage_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      registrations: {
        Row: {
          created_at: string
          created_by: string | null
          file_id: string | null
          id: string
          number: string
          organization_id: string
          remarks: string | null
          type_id: string
          updated_at: string
          updated_by: string | null
          valid_from: string
          valid_to: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          file_id?: string | null
          id?: string
          number: string
          organization_id: string
          remarks?: string | null
          type_id: string
          updated_at?: string
          updated_by?: string | null
          valid_from: string
          valid_to?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          file_id?: string | null
          id?: string
          number?: string
          organization_id?: string
          remarks?: string | null
          type_id?: string
          updated_at?: string
          updated_by?: string | null
          valid_from?: string
          valid_to?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "registrations_organization_id_file_id_fkey"
            columns: ["organization_id", "file_id"]
            isOneToOne: false
            referencedRelation: "files"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "registrations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "registrations_organization_id_type_id_fkey"
            columns: ["organization_id", "type_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      resolutions: {
        Row: {
          abstained: number
          created_at: string
          created_by: string | null
          decided_on: string
          follow_up_by: string | null
          follow_up_done_on: string | null
          follow_up_due: string | null
          id: string
          meeting_id: string | null
          number: string
          organization_id: string
          passed: boolean
          proposed_by: string | null
          resolution_text: string
          seconded_by: string | null
          updated_at: string
          updated_by: string | null
          votes_against: number
          votes_for: number
        }
        ComputedFields: never
        Insert: {
          abstained?: number
          created_at?: string
          created_by?: string | null
          decided_on: string
          follow_up_by?: string | null
          follow_up_done_on?: string | null
          follow_up_due?: string | null
          id?: string
          meeting_id?: string | null
          number: string
          organization_id: string
          passed?: never
          proposed_by?: string | null
          resolution_text: string
          seconded_by?: string | null
          updated_at?: string
          updated_by?: string | null
          votes_against?: number
          votes_for?: number
        }
        Update: {
          abstained?: number
          created_at?: string
          created_by?: string | null
          decided_on?: string
          follow_up_by?: string | null
          follow_up_done_on?: string | null
          follow_up_due?: string | null
          id?: string
          meeting_id?: string | null
          number?: string
          organization_id?: string
          passed?: never
          proposed_by?: string | null
          resolution_text?: string
          seconded_by?: string | null
          updated_at?: string
          updated_by?: string | null
          votes_against?: number
          votes_for?: number
        }
        Relationships: [
          {
            foreignKeyName: "resolutions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resolutions_organization_id_follow_up_by_fkey"
            columns: ["organization_id", "follow_up_by"]
            isOneToOne: false
            referencedRelation: "organization_members"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "resolutions_organization_id_meeting_id_fkey"
            columns: ["organization_id", "meeting_id"]
            isOneToOne: false
            referencedRelation: "meetings"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "resolutions_organization_id_proposed_by_fkey"
            columns: ["organization_id", "proposed_by"]
            isOneToOne: false
            referencedRelation: "board_members"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "resolutions_organization_id_seconded_by_fkey"
            columns: ["organization_id", "seconded_by"]
            isOneToOne: false
            referencedRelation: "board_members"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      role_permissions: {
        Row: {
          organization_id: string
          permission: string
          role_id: string
        }
        ComputedFields: never
        Insert: {
          organization_id: string
          permission: string
          role_id: string
        }
        Update: {
          organization_id?: string
          permission?: string
          role_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "role_permissions_organization_id_role_id_fkey"
            columns: ["organization_id", "role_id"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "role_permissions_permission_fkey"
            columns: ["permission"]
            isOneToOne: false
            referencedRelation: "permissions"
            referencedColumns: ["key"]
          },
        ]
      }
      roles: {
        Row: {
          active: boolean
          created_at: string
          created_by: string | null
          description: string | null
          full_access: boolean
          id: string
          key: string
          name: string
          organization_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          description?: string | null
          full_access?: boolean
          id?: string
          key: string
          name: string
          organization_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          description?: string | null
          full_access?: boolean
          id?: string
          key?: string
          name?: string
          organization_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "roles_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      service_deliveries: {
        Row: {
          batch_id: string | null
          beneficiary_id: string | null
          branch_id: string
          charges: number
          contribution: number
          cost: number
          created_at: string
          created_by: string | null
          department_id: string | null
          effort: string | null
          ends_on: string
          external: boolean
          id: string
          organization_id: string
          outcome: string | null
          outcome_note: string | null
          program_id: string | null
          provider_id: string
          receipt_no: string | null
          recommendation: string | null
          remarks: string | null
          schedule_id: string | null
          service_id: string
          starts_on: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          batch_id?: string | null
          beneficiary_id?: string | null
          branch_id: string
          charges?: number
          contribution?: number
          cost?: number
          created_at?: string
          created_by?: string | null
          department_id?: string | null
          effort?: string | null
          ends_on: string
          external?: boolean
          id?: string
          organization_id: string
          outcome?: string | null
          outcome_note?: string | null
          program_id?: string | null
          provider_id: string
          receipt_no?: string | null
          recommendation?: string | null
          remarks?: string | null
          schedule_id?: string | null
          service_id: string
          starts_on: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          batch_id?: string | null
          beneficiary_id?: string | null
          branch_id?: string
          charges?: number
          contribution?: number
          cost?: number
          created_at?: string
          created_by?: string | null
          department_id?: string | null
          effort?: string | null
          ends_on?: string
          external?: boolean
          id?: string
          organization_id?: string
          outcome?: string | null
          outcome_note?: string | null
          program_id?: string | null
          provider_id?: string
          receipt_no?: string | null
          recommendation?: string | null
          remarks?: string | null
          schedule_id?: string | null
          service_id?: string
          starts_on?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "service_deliveries_organization_id_batch_id_fkey"
            columns: ["organization_id", "batch_id"]
            isOneToOne: false
            referencedRelation: "batches"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "service_deliveries_organization_id_beneficiary_id_fkey"
            columns: ["organization_id", "beneficiary_id"]
            isOneToOne: false
            referencedRelation: "beneficiaries"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "service_deliveries_organization_id_branch_id_fkey"
            columns: ["organization_id", "branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "service_deliveries_organization_id_department_id_fkey"
            columns: ["organization_id", "department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "service_deliveries_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_deliveries_organization_id_program_id_fkey"
            columns: ["organization_id", "program_id"]
            isOneToOne: false
            referencedRelation: "programs"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "service_deliveries_organization_id_provider_id_fkey"
            columns: ["organization_id", "provider_id"]
            isOneToOne: false
            referencedRelation: "service_providers"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "service_deliveries_organization_id_schedule_id_fkey"
            columns: ["organization_id", "schedule_id"]
            isOneToOne: false
            referencedRelation: "service_schedules"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "service_deliveries_organization_id_service_id_fkey"
            columns: ["organization_id", "service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      service_providers: {
        Row: {
          active: boolean
          address: string | null
          availability: string | null
          code: string
          created_at: string
          created_by: string | null
          email: string | null
          id: string
          member_id: string | null
          mobile: string | null
          name: string
          organization_id: string
          phone: string | null
          type_id: string | null
          updated_at: string
          updated_by: string | null
          weekdays: number[]
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          address?: string | null
          availability?: string | null
          code: string
          created_at?: string
          created_by?: string | null
          email?: string | null
          id?: string
          member_id?: string | null
          mobile?: string | null
          name: string
          organization_id: string
          phone?: string | null
          type_id?: string | null
          updated_at?: string
          updated_by?: string | null
          weekdays?: number[]
        }
        Update: {
          active?: boolean
          address?: string | null
          availability?: string | null
          code?: string
          created_at?: string
          created_by?: string | null
          email?: string | null
          id?: string
          member_id?: string | null
          mobile?: string | null
          name?: string
          organization_id?: string
          phone?: string | null
          type_id?: string | null
          updated_at?: string
          updated_by?: string | null
          weekdays?: number[]
        }
        Relationships: [
          {
            foreignKeyName: "service_providers_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_providers_organization_id_member_id_fkey"
            columns: ["organization_id", "member_id"]
            isOneToOne: false
            referencedRelation: "organization_members"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "service_providers_organization_id_type_id_fkey"
            columns: ["organization_id", "type_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      service_schedules: {
        Row: {
          batch_id: string | null
          beneficiary_id: string | null
          branch_id: string
          cancel_reason: string | null
          charges: number
          contribution: number
          cost: number
          created_at: string
          created_by: string | null
          department_id: string | null
          effort: string | null
          ends_on: string | null
          external: boolean
          id: string
          organization_id: string
          program_id: string | null
          provider_id: string | null
          recommendation: string | null
          remarks: string | null
          scheduled_on: string
          service_id: string
          status: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          batch_id?: string | null
          beneficiary_id?: string | null
          branch_id: string
          cancel_reason?: string | null
          charges?: number
          contribution?: number
          cost?: number
          created_at?: string
          created_by?: string | null
          department_id?: string | null
          effort?: string | null
          ends_on?: string | null
          external?: boolean
          id?: string
          organization_id: string
          program_id?: string | null
          provider_id?: string | null
          recommendation?: string | null
          remarks?: string | null
          scheduled_on: string
          service_id: string
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          batch_id?: string | null
          beneficiary_id?: string | null
          branch_id?: string
          cancel_reason?: string | null
          charges?: number
          contribution?: number
          cost?: number
          created_at?: string
          created_by?: string | null
          department_id?: string | null
          effort?: string | null
          ends_on?: string | null
          external?: boolean
          id?: string
          organization_id?: string
          program_id?: string | null
          provider_id?: string | null
          recommendation?: string | null
          remarks?: string | null
          scheduled_on?: string
          service_id?: string
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "service_schedules_organization_id_batch_id_fkey"
            columns: ["organization_id", "batch_id"]
            isOneToOne: false
            referencedRelation: "batches"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "service_schedules_organization_id_beneficiary_id_fkey"
            columns: ["organization_id", "beneficiary_id"]
            isOneToOne: false
            referencedRelation: "beneficiaries"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "service_schedules_organization_id_branch_id_fkey"
            columns: ["organization_id", "branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "service_schedules_organization_id_department_id_fkey"
            columns: ["organization_id", "department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "service_schedules_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_schedules_organization_id_program_id_fkey"
            columns: ["organization_id", "program_id"]
            isOneToOne: false
            referencedRelation: "programs"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "service_schedules_organization_id_provider_id_fkey"
            columns: ["organization_id", "provider_id"]
            isOneToOne: false
            referencedRelation: "service_providers"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "service_schedules_organization_id_service_id_fkey"
            columns: ["organization_id", "service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      service_sessions: {
        Row: {
          batch_id: string | null
          beneficiary_id: string | null
          created_at: string
          created_by: string | null
          ends_at: string
          id: string
          organization_id: string
          provider_id: string
          remarks: string | null
          service_id: string
          session_on: string
          starts_at: string
          status_id: string
          type_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          batch_id?: string | null
          beneficiary_id?: string | null
          created_at?: string
          created_by?: string | null
          ends_at: string
          id?: string
          organization_id: string
          provider_id: string
          remarks?: string | null
          service_id: string
          session_on: string
          starts_at: string
          status_id: string
          type_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          batch_id?: string | null
          beneficiary_id?: string | null
          created_at?: string
          created_by?: string | null
          ends_at?: string
          id?: string
          organization_id?: string
          provider_id?: string
          remarks?: string | null
          service_id?: string
          session_on?: string
          starts_at?: string
          status_id?: string
          type_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "service_sessions_organization_id_batch_id_fkey"
            columns: ["organization_id", "batch_id"]
            isOneToOne: false
            referencedRelation: "batches"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "service_sessions_organization_id_beneficiary_id_fkey"
            columns: ["organization_id", "beneficiary_id"]
            isOneToOne: false
            referencedRelation: "beneficiaries"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "service_sessions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_sessions_organization_id_provider_id_fkey"
            columns: ["organization_id", "provider_id"]
            isOneToOne: false
            referencedRelation: "service_providers"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "service_sessions_organization_id_service_id_fkey"
            columns: ["organization_id", "service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "service_sessions_organization_id_status_id_fkey"
            columns: ["organization_id", "status_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "service_sessions_organization_id_type_id_fkey"
            columns: ["organization_id", "type_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      services: {
        Row: {
          active: boolean
          charges: number
          code: string
          cost: number
          created_at: string
          created_by: string | null
          department_id: string
          description: string | null
          effort: string | null
          external: boolean
          group_type: string
          id: string
          name: string
          organization_id: string
          outcome: string | null
          type_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          charges?: number
          code: string
          cost?: number
          created_at?: string
          created_by?: string | null
          department_id: string
          description?: string | null
          effort?: string | null
          external?: boolean
          group_type?: string
          id?: string
          name: string
          organization_id: string
          outcome?: string | null
          type_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          active?: boolean
          charges?: number
          code?: string
          cost?: number
          created_at?: string
          created_by?: string | null
          department_id?: string
          description?: string | null
          effort?: string | null
          external?: boolean
          group_type?: string
          id?: string
          name?: string
          organization_id?: string
          outcome?: string | null
          type_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "services_organization_id_department_id_fkey"
            columns: ["organization_id", "department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "services_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "services_organization_id_type_id_fkey"
            columns: ["organization_id", "type_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      setup_templates: {
        Row: {
          content: NonNullable<Json>
          part: string
          sort: number
          template: string
        }
        ComputedFields: never
        Insert: {
          content: NonNullable<Json>
          part: string
          sort?: number
          template: string
        }
        Update: {
          content?: NonNullable<Json>
          part?: string
          sort?: number
          template?: string
        }
        Relationships: []
      }
      sign_in_events: {
        Row: {
          at: string
          event: string
          id: number
          ip: unknown
          organization_id: string | null
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          at?: string
          event: string
          id?: never
          ip?: unknown
          organization_id?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          at?: string
          event?: string
          id?: never
          ip?: unknown
          organization_id?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sign_in_events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      special_days: {
        Row: {
          active: boolean
          created_at: string
          created_by: string | null
          day: number
          id: string
          month: number
          name: string
          name_hi: string | null
          organization_id: string
          updated_at: string
          updated_by: string | null
          year: number | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          day: number
          id?: string
          month: number
          name: string
          name_hi?: string | null
          organization_id: string
          updated_at?: string
          updated_by?: string | null
          year?: number | null
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          day?: number
          id?: string
          month?: number
          name?: string
          name_hi?: string | null
          organization_id?: string
          updated_at?: string
          updated_by?: string | null
          year?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "special_days_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      storage_settings: {
        Row: {
          created_at: string
          created_by: string | null
          limit_bytes: number
          organization_id: string
          stop_percent: number
          trash_days: number
          updated_at: string
          updated_by: string | null
          warn_percent: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          limit_bytes?: number
          organization_id: string
          stop_percent?: number
          trash_days?: number
          updated_at?: string
          updated_by?: string | null
          warn_percent?: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          limit_bytes?: number
          organization_id?: string
          stop_percent?: number
          trash_days?: number
          updated_at?: string
          updated_by?: string | null
          warn_percent?: number
        }
        Relationships: [
          {
            foreignKeyName: "storage_settings_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      stories: {
        Row: {
          audience: string | null
          channels: string[]
          created_at: string
          created_by: string | null
          goal: string | null
          hashtags: string | null
          id: string
          key_messages: string | null
          kind_id: string
          language_id: string
          organization_id: string
          program_id: string | null
          published_link: string | null
          status_id: string
          story_text: string | null
          summary: string | null
          timeline: string | null
          title: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          audience?: string | null
          channels?: string[]
          created_at?: string
          created_by?: string | null
          goal?: string | null
          hashtags?: string | null
          id?: string
          key_messages?: string | null
          kind_id: string
          language_id: string
          organization_id: string
          program_id?: string | null
          published_link?: string | null
          status_id: string
          story_text?: string | null
          summary?: string | null
          timeline?: string | null
          title: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          audience?: string | null
          channels?: string[]
          created_at?: string
          created_by?: string | null
          goal?: string | null
          hashtags?: string | null
          id?: string
          key_messages?: string | null
          kind_id?: string
          language_id?: string
          organization_id?: string
          program_id?: string | null
          published_link?: string | null
          status_id?: string
          story_text?: string | null
          summary?: string | null
          timeline?: string | null
          title?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "stories_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stories_organization_id_kind_id_fkey"
            columns: ["organization_id", "kind_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "stories_organization_id_language_id_fkey"
            columns: ["organization_id", "language_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "stories_organization_id_program_id_fkey"
            columns: ["organization_id", "program_id"]
            isOneToOne: false
            referencedRelation: "programs"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "stories_organization_id_status_id_fkey"
            columns: ["organization_id", "status_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      story_photos: {
        Row: {
          organization_id: string
          photo_id: string
          sort: number
          story_id: string
        }
        ComputedFields: never
        Insert: {
          organization_id: string
          photo_id: string
          sort?: number
          story_id: string
        }
        Update: {
          organization_id?: string
          photo_id?: string
          sort?: number
          story_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "story_photos_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "story_photos_organization_id_photo_id_fkey"
            columns: ["organization_id", "photo_id"]
            isOneToOne: false
            referencedRelation: "photos"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "story_photos_organization_id_story_id_fkey"
            columns: ["organization_id", "story_id"]
            isOneToOne: false
            referencedRelation: "stories"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      story_themes: {
        Row: {
          organization_id: string
          story_id: string
          theme_id: string
        }
        ComputedFields: never
        Insert: {
          organization_id: string
          story_id: string
          theme_id: string
        }
        Update: {
          organization_id?: string
          story_id?: string
          theme_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "story_themes_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "story_themes_organization_id_story_id_fkey"
            columns: ["organization_id", "story_id"]
            isOneToOne: false
            referencedRelation: "stories"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "story_themes_organization_id_theme_id_fkey"
            columns: ["organization_id", "theme_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      tally_exports: {
        Row: {
          company: string
          created_at: string
          created_by: string | null
          entry_count: number
          expense: number
          from_date: string
          id: string
          income: number
          organization_id: string
          to_date: string
          unlock_reason: string | null
          unlocked_at: string | null
          unlocked_by: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          company: string
          created_at?: string
          created_by?: string | null
          entry_count: number
          expense: number
          from_date: string
          id?: string
          income: number
          organization_id: string
          to_date: string
          unlock_reason?: string | null
          unlocked_at?: string | null
          unlocked_by?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          company?: string
          created_at?: string
          created_by?: string | null
          entry_count?: number
          expense?: number
          from_date?: string
          id?: string
          income?: number
          organization_id?: string
          to_date?: string
          unlock_reason?: string | null
          unlocked_at?: string | null
          unlocked_by?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tally_exports_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      username_logins: {
        Row: {
          organization_id: string
          user_id: string
          username: string
        }
        ComputedFields: never
        Insert: {
          organization_id: string
          user_id: string
          username: string
        }
        Update: {
          organization_id?: string
          user_id?: string
          username?: string
        }
        Relationships: [
          {
            foreignKeyName: "username_logins_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "username_logins_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      volunteer_activities: {
        Row: {
          branch_id: string
          contact_id: string
          created_at: string
          created_by: string | null
          deliverables: string | null
          department_id: string | null
          description: string | null
          ends_on: string
          file_id: string | null
          id: string
          name_id: string
          needed: number
          organization_id: string
          stage_id: string
          starts_on: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          branch_id: string
          contact_id: string
          created_at?: string
          created_by?: string | null
          deliverables?: string | null
          department_id?: string | null
          description?: string | null
          ends_on: string
          file_id?: string | null
          id?: string
          name_id: string
          needed: number
          organization_id: string
          stage_id: string
          starts_on: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          branch_id?: string
          contact_id?: string
          created_at?: string
          created_by?: string | null
          deliverables?: string | null
          department_id?: string | null
          description?: string | null
          ends_on?: string
          file_id?: string | null
          id?: string
          name_id?: string
          needed?: number
          organization_id?: string
          stage_id?: string
          starts_on?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "volunteer_activities_organization_id_branch_id_fkey"
            columns: ["organization_id", "branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "volunteer_activities_organization_id_contact_id_fkey"
            columns: ["organization_id", "contact_id"]
            isOneToOne: false
            referencedRelation: "organization_members"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "volunteer_activities_organization_id_department_id_fkey"
            columns: ["organization_id", "department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "volunteer_activities_organization_id_file_id_fkey"
            columns: ["organization_id", "file_id"]
            isOneToOne: false
            referencedRelation: "files"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "volunteer_activities_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "volunteer_activities_organization_id_name_id_fkey"
            columns: ["organization_id", "name_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "volunteer_activities_organization_id_stage_id_fkey"
            columns: ["organization_id", "stage_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      volunteer_activity_skills: {
        Row: {
          activity_id: string
          level_id: string | null
          organization_id: string
          skill_id: string
        }
        ComputedFields: never
        Insert: {
          activity_id: string
          level_id?: string | null
          organization_id: string
          skill_id: string
        }
        Update: {
          activity_id?: string
          level_id?: string | null
          organization_id?: string
          skill_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "volunteer_activity_skills_organization_id_activity_id_fkey"
            columns: ["organization_id", "activity_id"]
            isOneToOne: false
            referencedRelation: "volunteer_activities"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "volunteer_activity_skills_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "volunteer_activity_skills_organization_id_level_id_fkey"
            columns: ["organization_id", "level_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "volunteer_activity_skills_organization_id_skill_id_fkey"
            columns: ["organization_id", "skill_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      volunteer_assignments: {
        Row: {
          activity_id: string
          created_at: string
          created_by: string | null
          hours: number | null
          organization_id: string
          updated_at: string
          updated_by: string | null
          volunteer_id: string
        }
        ComputedFields: never
        Insert: {
          activity_id: string
          created_at?: string
          created_by?: string | null
          hours?: number | null
          organization_id: string
          updated_at?: string
          updated_by?: string | null
          volunteer_id: string
        }
        Update: {
          activity_id?: string
          created_at?: string
          created_by?: string | null
          hours?: number | null
          organization_id?: string
          updated_at?: string
          updated_by?: string | null
          volunteer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "volunteer_assignments_organization_id_activity_id_fkey"
            columns: ["organization_id", "activity_id"]
            isOneToOne: false
            referencedRelation: "volunteer_activities"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "volunteer_assignments_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "volunteer_assignments_organization_id_volunteer_id_fkey"
            columns: ["organization_id", "volunteer_id"]
            isOneToOne: false
            referencedRelation: "volunteers"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      volunteers: {
        Row: {
          branch_id: string
          created_at: string
          created_by: string | null
          data: NonNullable<Json>
          email: string | null
          file_no: string
          id: string
          name: string
          organization_id: string
          phone: string | null
          registered_on: string
          status_id: string
          type_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          branch_id: string
          created_at?: string
          created_by?: string | null
          data?: NonNullable<Json>
          email?: string | null
          file_no: string
          id?: string
          name: string
          organization_id: string
          phone?: string | null
          registered_on?: string
          status_id: string
          type_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          branch_id?: string
          created_at?: string
          created_by?: string | null
          data?: NonNullable<Json>
          email?: string | null
          file_no?: string
          id?: string
          name?: string
          organization_id?: string
          phone?: string | null
          registered_on?: string
          status_id?: string
          type_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "volunteers_organization_id_branch_id_fkey"
            columns: ["organization_id", "branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "volunteers_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "volunteers_organization_id_status_id_fkey"
            columns: ["organization_id", "status_id"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "volunteers_organization_id_type_id_fkey"
            columns: ["organization_id", "type_id"]
            isOneToOne: false
            referencedRelation: "record_types"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      voucher_counters: {
        Row: {
          next_value: number
          organization_id: string
          year_start: string
        }
        ComputedFields: never
        Insert: {
          next_value?: number
          organization_id: string
          year_start: string
        }
        Update: {
          next_value?: number
          organization_id?: string
          year_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "voucher_counters_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_invitation: { Args: { p_token: string }; Returns: string }
      accept_policy: {
        Args: { p_policy: string; p_version: string }
        Returns: undefined
      }
      adjust_payroll: {
        Args: {
          p_addition: number
          p_deduction: number
          p_line: string
          p_note: string
        }
        Returns: undefined
      }
      approve_claim: {
        Args: { p_claim: string; p_total: number }
        Returns: string
      }
      approve_payroll: {
        Args: { p_run: string; p_total: number }
        Returns: undefined
      }
      approved_leave: {
        Args: { p_from: string; p_org: string; p_to: string }
        Returns: {
          employee_id: string
          ends_on: string
          every_day: boolean
          half_day: boolean
          starts_on: string
          type_id: string
        }[]
      }
      beneficiary_counts: {
        Args: { p_branch: string; p_from: string; p_org: string; p_to: string }
        Returns: {
          a: string
          b: string
          chart: string
          n: number
        }[]
      }
      can_open_file: { Args: { p_file: string }; Returns: boolean }
      cancel_in_kind: {
        Args: { p_gift: string; p_reason: string }
        Returns: undefined
      }
      cancel_leave: {
        Args: { p_note?: string; p_request: string }
        Returns: undefined
      }
      cancel_receipt: {
        Args: { p_reason: string; p_receipt: string }
        Returns: undefined
      }
      claim_counts: {
        Args: { p_org: string }
        Returns: {
          claims: number
          status: string
        }[]
      }
      claim_rules: {
        Args: { p_org: string }
        Returns: {
          admin_above: number
          bill_above: number
          i_supervise: boolean
          supervisor: string
        }[]
      }
      compliance_due: {
        Args: { p_org?: string }
        Returns: {
          days: number
          due_on: string
          kind: string
          name: string
          organization_id: string
          owner_user: string
          period: string
          record_id: string
          stage: string
        }[]
      }
      create_organization: {
        Args: {
          p_name: string
          p_short_name: string
          p_slug: string
          p_template?: string
        }
        Returns: string
      }
      create_tally_export: {
        Args: {
          p_count: number
          p_from: string
          p_org: string
          p_to: string
          p_total: number
        }
        Returns: string
      }
      decide_leave: {
        Args: { p_approve: boolean; p_note?: string; p_request: string }
        Returns: undefined
      }
      delete_trashed_photos: {
        Args: { p_ids: string[]; p_org: string }
        Returns: {
          file_id: string
          storage_key: string
        }[]
      }
      donation_accounts: {
        Args: { p_org: string }
        Returns: {
          active: boolean
          id: string
          name: string
        }[]
      }
      donation_finance_categories: {
        Args: { p_org: string }
        Returns: {
          active: boolean
          id: string
          name: string
        }[]
      }
      donation_summary: {
        Args: { p_from: string; p_org: string; p_to: string }
        Returns: {
          amount: number
          key: string
          month_amount: number
          n: number
          part: string
        }[]
      }
      donation_tax_check: { Args: { p_donation: string }; Returns: string }
      donor_totals: {
        Args: { p_above?: number; p_from: string; p_org: string; p_to: string }
        Returns: {
          donor_id: string
          last_on: string
          n: number
          total: number
        }[]
      }
      entry_checks: {
        Args: { p_ids: string[]; p_org: string }
        Returns: {
          duplicate: boolean
          id: string
          no_bill: boolean
          unusual: boolean
        }[]
      }
      fee_accounts: {
        Args: { p_org: string }
        Returns: {
          id: string
          name: string
        }[]
      }
      fee_categories: {
        Args: { p_org: string }
        Returns: {
          active: boolean
          id: string
          name: string
        }[]
      }
      finance_months: {
        Args: {
          p_from: string
          p_org: string
          p_pending: boolean
          p_to: string
        }
        Returns: {
          expense: number
          income: number
          month: string
        }[]
      }
      finance_report: {
        Args: {
          p_from: string
          p_group: string
          p_org: string
          p_pending: boolean
          p_to: string
        }
        Returns: {
          entries: number
          expense: number
          income: number
          label: string
        }[]
      }
      finance_summary: {
        Args: { p_org: string }
        Returns: {
          balance: number
          claims_to_approve: number
          claims_to_pay: number
          month_expense: number
          month_income: number
          not_exported: number
          waiting: number
          year_expense: number
          year_income: number
          year_start: string
        }[]
      }
      finish_induction: { Args: { p_employee: string }; Returns: string }
      governance_numbers: {
        Args: { p_org: string }
        Returns: {
          key: string
          n: number
        }[]
      }
      hr_people: {
        Args: { p_org: string }
        Returns: {
          active: boolean
          branch_id: string
          code: string
          department_id: string
          designation_id: string
          id: string
          joined_on: string
          left_on: string
          name: string
        }[]
      }
      impact_totals: {
        Args: { p_org: string }
        Returns: {
          key: string
          n: number
        }[]
      }
      issue_in_kind_receipt: { Args: { p_gift: string }; Returns: string }
      issue_receipt: { Args: { p_donation: string }; Returns: string }
      known_photos: {
        Args: { p_hashes: string[]; p_org: string }
        Returns: string[]
      }
      leave_balance: {
        Args: { p_day?: string; p_employee?: string; p_org: string }
        Returns: {
          allowed: number
          employee_id: string
          taken: number
          type_id: string
          waiting: number
        }[]
      }
      marketing_numbers: {
        Args: { p_org: string }
        Returns: {
          key: string
          n: number
        }[]
      }
      meeting_people: {
        Args: { p_meeting: string }
        Returns: {
          association_member_id: string
          board_member_id: string
          email: string
          name: string
          number: string
          present: boolean
          role_id: string
        }[]
      }
      meeting_quorum: {
        Args: { p_meeting: string }
        Returns: {
          expected: number
          needed: number
          present: number
        }[]
      }
      members_with_fees: {
        Args: { p_org: string }
        Returns: {
          active: boolean
          email: string
          fee: number
          fee_status: string
          governing_body: boolean
          id: string
          joined_on: string
          name: string
          number: string
          paid_amount: number
          paid_on: string
          payment_id: string
          phone: string
          remarks: string
          type_id: string
          year_start: string
        }[]
      }
      missing_papers: {
        Args: { p_org: string }
        Returns: {
          employee_id: string
          missing: string[]
        }[]
      }
      move_beneficiary: {
        Args: {
          p_beneficiary: string
          p_branch: string
          p_on?: string
          p_reason?: string
        }
        Returns: undefined
      }
      my_flash_updates: {
        Args: { p_org: string }
        Returns: {
          description: string
          ends_on: string
          id: string
          is_new: boolean
          name: string
          starts_on: string
        }[]
      }
      my_policies: {
        Args: { p_org: string }
        Returns: {
          accepted_on: string
          approved_on: string
          collect_declarations: boolean
          file_id: string
          id: string
          summary: string
          title: string
          version: string
        }[]
      }
      notice_sent: {
        Args: { p_count: number; p_meeting: string }
        Returns: undefined
      }
      pay_claim_bills: {
        Args: {
          p_bills: string[]
          p_org: string
          p_paid_on: string
          p_reference: string
          p_source: string
          p_total: number
        }
        Returns: number
      }
      pay_payroll: {
        Args: {
          p_paid_on: string
          p_reference: string
          p_run: string
          p_source: string
          p_total: number
        }
        Returns: undefined
      }
      payouts: {
        Args: { p_from: string; p_org: string; p_to: string }
        Returns: {
          amount: number
          bills: number
          name: string
          person_id: string
        }[]
      }
      payroll_accounts: {
        Args: { p_org: string }
        Returns: {
          id: string
          name: string
        }[]
      }
      payroll_gaps: {
        Args: { p_month: string; p_org: string }
        Returns: {
          employee_id: string
          name: string
          problem: string
        }[]
      }
      payslips_sent: { Args: { p_lines: string[] }; Returns: undefined }
      people_to_pay: {
        Args: { p_org: string }
        Returns: {
          amount: number
          claims: number
          name: string
          oldest_bill: string
          person_id: string
        }[]
      }
      photo_files_due: {
        Args: { p_limit?: number }
        Returns: {
          file_id: string
          storage_key: string
        }[]
      }
      photo_files_gone: { Args: { p_files: string[] }; Returns: number }
      photo_on_home: {
        Args: { p_photo: string; p_title: string }
        Returns: undefined
      }
      policy_counts: {
        Args: { p_org: string }
        Returns: {
          accepted: number
          expected: number
          policy_id: string
        }[]
      }
      policy_people: {
        Args: { p_org: string; p_policy?: string }
        Returns: {
          accepted_on: string
          board_member_id: string
          member_id: string
          name: string
          policy_id: string
        }[]
      }
      prepare_payroll: {
        Args: { p_month: string; p_org: string }
        Returns: string
      }
      program_choices: {
        Args: { p_org: string }
        Returns: {
          id: string
          is_open: boolean
          name: string
        }[]
      }
      program_heads: {
        Args: { p_program: string }
        Returns: {
          budget: number
          category: string
          category_id: string
          head_id: string
          spent: number
        }[]
      }
      program_money: {
        Args: { p_org: string }
        Returns: {
          program_id: string
          received: number
          spent: number
          unpaid_claims: number
        }[]
      }
      program_now: {
        Args: { p_org: string }
        Returns: {
          key: string
          n: number
        }[]
      }
      program_numbers: {
        Args: { p_program: string }
        Returns: {
          key: string
          n: number
        }[]
      }
      program_overview: {
        Args: { p_from: string; p_org: string; p_to: string }
        Returns: {
          key: string
          n: number
        }[]
      }
      read_flash_updates: { Args: { p_org: string }; Returns: undefined }
      readiness: {
        Args: { p_org: string }
        Returns: {
          active: boolean
          answer: string
          auto: boolean
          id: string
          label: string
          label_hi: string
          must_have: boolean
          note: string
          result: string
          section: string
        }[]
      }
      receipt_sent: {
        Args: { p_receipt: string; p_to: string }
        Returns: undefined
      }
      record_membership_fee: {
        Args: {
          p_amount: number
          p_member: string
          p_paid_on: string
          p_reference: string
          p_source: string
          p_year_start: string
        }
        Returns: string
      }
      reopen_payroll: {
        Args: { p_reason: string; p_run: string }
        Returns: undefined
      }
      return_claim: {
        Args: { p_bill: string; p_note: string }
        Returns: undefined
      }
      review_entries: {
        Args: {
          p_approve: boolean
          p_ids: string[]
          p_note?: string
          p_org: string
          p_total: number
        }
        Returns: number
      }
      review_photos: {
        Args: {
          p_approve: boolean
          p_ids: string[]
          p_org: string
          p_reason?: string
        }
        Returns: number
      }
      salary_categories: {
        Args: { p_org: string }
        Returns: {
          active: boolean
          id: string
          name: string
        }[]
      }
      save_assessment: {
        Args: {
          p_answers: Json
          p_batch: string
          p_beneficiary: string
          p_id: string
          p_note: string
          p_on: string
          p_template: string
          p_volunteer: string
        }
        Returns: string
      }
      save_attendance: {
        Args: { p_day: string; p_marks: Json; p_org: string }
        Returns: number
      }
      save_member_access: {
        Args: {
          p_all_branches: boolean
          p_branches: string[]
          p_department: string
          p_main_branch: string
          p_member: string
          p_modules: string[]
          p_role: string
        }
        Returns: undefined
      }
      save_role_permissions: {
        Args: { p_permissions: string[]; p_role: string }
        Returns: undefined
      }
      search_everywhere: {
        Args: {
          p_kinds: string[]
          p_limit?: number
          p_org: string
          p_text: string
        }
        Returns: {
          detail: string
          id: string
          kind: string
          target: string
          title: string
        }[]
      }
      service_counts: {
        Args: {
          p_branch: string
          p_from: string
          p_org: string
          p_provider: string
          p_to: string
        }
        Returns: {
          a: string
          b: string
          chart: string
          n: number
        }[]
      }
      set_attendance: {
        Args: { p_board: string[]; p_meeting: string; p_members: string[] }
        Returns: undefined
      }
      set_beneficiary_status: {
        Args: {
          p_beneficiary: string
          p_on?: string
          p_reason?: string
          p_status: string
        }
        Returns: undefined
      }
      set_declarations: {
        Args: { p_board: string[]; p_on: string; p_policy: string }
        Returns: undefined
      }
      set_donation_status: {
        Args: {
          p_ids: string[]
          p_on?: string
          p_org: string
          p_reason?: string
          p_status: string
        }
        Returns: number
      }
      set_field_types: {
        Args: { p_field: string; p_types: string[] }
        Returns: undefined
      }
      set_post_photos: {
        Args: { p_ids: string[]; p_post: string }
        Returns: undefined
      }
      set_section_types: {
        Args: { p_section: string; p_types: string[] }
        Returns: undefined
      }
      set_story_parts: {
        Args: { p_photos: string[]; p_story: string; p_themes: string[] }
        Returns: undefined
      }
      sign_minutes: { Args: { p_meeting: string }; Returns: undefined }
      sort_setup: {
        Args: { p_ids: string[]; p_table: string }
        Returns: undefined
      }
      staff_emails: {
        Args: { p_org: string }
        Returns: {
          email: string
          user_id: string
        }[]
      }
      start_induction: {
        Args: {
          p_branch: string
          p_joined: string
          p_name: string
          p_org: string
          p_type: string
        }
        Returns: string
      }
      storage_by_program: {
        Args: { p_org: string }
        Returns: {
          bytes: number
          name: string
          photos: number
          program_id: string
        }[]
      }
      storage_state: {
        Args: { p_org: string }
        Returns: {
          limit_bytes: number
          percent: number
          stop_percent: number
          used: number
          warn_percent: number
        }[]
      }
      submit_claim: {
        Args: {
          p_bills: Json
          p_claim: string
          p_org: string
          p_program: string
          p_purpose: string
          p_remarks: string
        }
        Returns: string
      }
      trash_photos: {
        Args: { p_ids: string[]; p_org: string; p_trash: boolean }
        Returns: number
      }
      undo_claim_payment: {
        Args: { p_bill: string; p_reason: string }
        Returns: undefined
      }
      undo_membership_fee: { Args: { p_payment: string }; Returns: undefined }
      undo_payroll_payment: {
        Args: { p_reason: string; p_run: string }
        Returns: undefined
      }
      unlock_tally_export: {
        Args: { p_export: string; p_reason: string }
        Returns: number
      }
      upcoming_occasions: {
        Args: { p_days?: number; p_org: string }
        Returns: {
          donor_id: string
          email: string
          falls_on: string
          name: string
          occasion: string
          phone: string
          relationship: string
        }[]
      }
      work_numbers: {
        Args: { p_from: string; p_org: string; p_to: string }
        Returns: {
          key: string
          n: number
        }[]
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

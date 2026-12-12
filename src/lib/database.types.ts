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
      avisos_enviados: {
        Row: {
          canal: string
          dia: string
          enviado_em: string
          id: number
          parcela_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          canal: string
          dia: string
          enviado_em?: string
          id?: never
          parcela_id: string
          user_id: string
        }
        Update: {
          canal?: string
          dia?: string
          enviado_em?: string
          id?: never
          parcela_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "avisos_enviados_parcela_id_fkey"
            columns: ["parcela_id"]
            isOneToOne: false
            referencedRelation: "parcelas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avisos_enviados_parcela_id_fkey"
            columns: ["parcela_id"]
            isOneToOne: false
            referencedRelation: "v_parcelas"
            referencedColumns: ["id"]
          },
        ]
      }
      cartoes: {
        Row: {
          arquivado: boolean
          cor: string
          criado_em: string
          dia_fechamento: number
          dia_vencimento: number
          final: string | null
          id: string
          limite: number | null
          nome: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          arquivado?: boolean
          cor?: string
          criado_em?: string
          dia_fechamento: number
          dia_vencimento: number
          final?: string | null
          id?: string
          limite?: number | null
          nome: string
          user_id?: string
        }
        Update: {
          arquivado?: boolean
          cor?: string
          criado_em?: string
          dia_fechamento?: number
          dia_vencimento?: number
          final?: string | null
          id?: string
          limite?: number | null
          nome?: string
          user_id?: string
        }
        Relationships: []
      }
      categorias: {
        Row: {
          arquivada: boolean
          cor: string
          criado_em: string
          icone: string
          id: string
          natureza: string
          nome: string
          ordem: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          arquivada?: boolean
          cor?: string
          criado_em?: string
          icone?: string
          id?: string
          natureza: string
          nome: string
          ordem?: number
          user_id?: string
        }
        Update: {
          arquivada?: boolean
          cor?: string
          criado_em?: string
          icone?: string
          id?: string
          natureza?: string
          nome?: string
          ordem?: number
          user_id?: string
        }
        Relationships: []
      }
      categorias_padrao: {
        Row: {
          cor: string
          icone: string
          natureza: string
          nome: string
          ordem: number
        }
        ComputedFields: never
        Insert: {
          cor: string
          icone: string
          natureza: string
          nome: string
          ordem: number
        }
        Update: {
          cor?: string
          icone?: string
          natureza?: string
          nome?: string
          ordem?: number
        }
        Relationships: []
      }
      compromissos: {
        Row: {
          atualizado_em: string
          cartao_id: string | null
          categoria_id: string | null
          conta_recebimento_id: string | null
          criado_em: string
          data_compra: string
          descricao: string
          dia_vencimento: number
          encerrado_em: string | null
          forma_pagamento: string | null
          id: string
          meses_gerados: number
          natureza: string
          num_parcelas: number | null
          observacao: string | null
          origem: string
          origem_ref: string | null
          parcelas_pagas_antes: number
          primeiro_vencimento: string
          tipo: string
          user_id: string
          valor_parcela: number
          valor_total: number | null
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          cartao_id?: string | null
          categoria_id?: string | null
          conta_recebimento_id?: string | null
          criado_em?: string
          data_compra?: string
          descricao: string
          dia_vencimento: number
          encerrado_em?: string | null
          forma_pagamento?: string | null
          id?: string
          meses_gerados?: number
          natureza?: string
          num_parcelas?: number | null
          observacao?: string | null
          origem?: string
          origem_ref?: string | null
          parcelas_pagas_antes?: number
          primeiro_vencimento: string
          tipo: string
          user_id?: string
          valor_parcela: number
          valor_total?: number | null
        }
        Update: {
          atualizado_em?: string
          cartao_id?: string | null
          categoria_id?: string | null
          conta_recebimento_id?: string | null
          criado_em?: string
          data_compra?: string
          descricao?: string
          dia_vencimento?: number
          encerrado_em?: string | null
          forma_pagamento?: string | null
          id?: string
          meses_gerados?: number
          natureza?: string
          num_parcelas?: number | null
          observacao?: string | null
          origem?: string
          origem_ref?: string | null
          parcelas_pagas_antes?: number
          primeiro_vencimento?: string
          tipo?: string
          user_id?: string
          valor_parcela?: number
          valor_total?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "compromissos_conta_recebimento_fk"
            columns: ["user_id", "conta_recebimento_id"]
            isOneToOne: false
            referencedRelation: "contas_recebimento"
            referencedColumns: ["user_id", "id"]
          },
          {
            foreignKeyName: "compromissos_user_id_cartao_id_fkey"
            columns: ["user_id", "cartao_id"]
            isOneToOne: false
            referencedRelation: "cartoes"
            referencedColumns: ["user_id", "id"]
          },
          {
            foreignKeyName: "compromissos_user_id_categoria_id_fkey"
            columns: ["user_id", "categoria_id"]
            isOneToOne: false
            referencedRelation: "categorias"
            referencedColumns: ["user_id", "id"]
          },
        ]
      }
      contas_recebimento: {
        Row: {
          arquivada: boolean
          banco: string | null
          cor: string
          criado_em: string
          documento: string | null
          id: string
          limite_mensal: number | null
          nome: string
          ordem: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          arquivada?: boolean
          banco?: string | null
          cor?: string
          criado_em?: string
          documento?: string | null
          id?: string
          limite_mensal?: number | null
          nome: string
          ordem?: number
          user_id?: string
        }
        Update: {
          arquivada?: boolean
          banco?: string | null
          cor?: string
          criado_em?: string
          documento?: string | null
          id?: string
          limite_mensal?: number | null
          nome?: string
          ordem?: number
          user_id?: string
        }
        Relationships: []
      }
      ia_uso: {
        Row: {
          criado_em: string
          custo_usd: number | null
          id: number
          modelo: string | null
          ok: boolean
          origem: string
          resposta: Json | null
          tokens_entrada: number | null
          tokens_saida: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          custo_usd?: number | null
          id?: never
          modelo?: string | null
          ok?: boolean
          origem: string
          resposta?: Json | null
          tokens_entrada?: number | null
          tokens_saida?: number | null
          user_id?: string
        }
        Update: {
          criado_em?: string
          custo_usd?: number | null
          id?: never
          modelo?: string | null
          ok?: boolean
          origem?: string
          resposta?: Json | null
          tokens_entrada?: number | null
          tokens_saida?: number | null
          user_id?: string
        }
        Relationships: []
      }
      parcelas: {
        Row: {
          compromisso_id: string
          criado_em: string
          id: string
          numero: number
          observacao: string | null
          pago_em: string | null
          user_id: string
          valor: number
          valor_pago: number | null
          vencimento: string
        }
        ComputedFields: never
        Insert: {
          compromisso_id: string
          criado_em?: string
          id?: string
          numero: number
          observacao?: string | null
          pago_em?: string | null
          user_id?: string
          valor: number
          valor_pago?: number | null
          vencimento: string
        }
        Update: {
          compromisso_id?: string
          criado_em?: string
          id?: string
          numero?: number
          observacao?: string | null
          pago_em?: string | null
          user_id?: string
          valor?: number
          valor_pago?: number | null
          vencimento?: string
        }
        Relationships: [
          {
            foreignKeyName: "parcelas_user_id_compromisso_id_fkey"
            columns: ["user_id", "compromisso_id"]
            isOneToOne: false
            referencedRelation: "compromissos"
            referencedColumns: ["user_id", "id"]
          },
          {
            foreignKeyName: "parcelas_user_id_compromisso_id_fkey"
            columns: ["user_id", "compromisso_id"]
            isOneToOne: false
            referencedRelation: "v_compromissos"
            referencedColumns: ["user_id", "id"]
          },
        ]
      }
      perfis: {
        Row: {
          ativo: boolean
          avisar_dias_antes: number
          avisos_ativos: boolean
          config: NonNullable<Json>
          criado_em: string
          email: string | null
          id: string
          nome: string
          plano: string
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          avisar_dias_antes?: number
          avisos_ativos?: boolean
          config?: NonNullable<Json>
          criado_em?: string
          email?: string | null
          id: string
          nome?: string
          plano?: string
          whatsapp?: string | null
        }
        Update: {
          ativo?: boolean
          avisar_dias_antes?: number
          avisos_ativos?: boolean
          config?: NonNullable<Json>
          criado_em?: string
          email?: string | null
          id?: string
          nome?: string
          plano?: string
          whatsapp?: string | null
        }
        Relationships: []
      }
      push_inscricoes: {
        Row: {
          aparelho: string | null
          auth: string
          criado_em: string
          endpoint: string
          id: string
          p256dh: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          aparelho?: string | null
          auth: string
          criado_em?: string
          endpoint: string
          id?: string
          p256dh: string
          user_id?: string
        }
        Update: {
          aparelho?: string | null
          auth?: string
          criado_em?: string
          endpoint?: string
          id?: string
          p256dh?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      v_compromissos: {
        Row: {
          atualizado_em: string | null
          cartao: string | null
          cartao_id: string | null
          categoria: string | null
          categoria_cor: string | null
          categoria_icone: string | null
          categoria_id: string | null
          conta_recebimento: string | null
          conta_recebimento_id: string | null
          criado_em: string | null
          data_compra: string | null
          descricao: string | null
          dia_vencimento: number | null
          encerrado_em: string | null
          forma_pagamento: string | null
          id: string | null
          meses_gerados: number | null
          natureza: string | null
          num_parcelas: number | null
          observacao: string | null
          origem: string | null
          origem_ref: string | null
          parcelas_abertas: number | null
          parcelas_pagas: number | null
          parcelas_pagas_antes: number | null
          primeiro_vencimento: string | null
          proximo_vencimento: string | null
          situacao: string | null
          termina_em: string | null
          tipo: string | null
          user_id: string | null
          valor_aberto: number | null
          valor_pago: number | null
          valor_parcela: number | null
          valor_total: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "compromissos_conta_recebimento_fk"
            columns: ["user_id", "conta_recebimento_id"]
            isOneToOne: false
            referencedRelation: "contas_recebimento"
            referencedColumns: ["user_id", "id"]
          },
          {
            foreignKeyName: "compromissos_user_id_cartao_id_fkey"
            columns: ["user_id", "cartao_id"]
            isOneToOne: false
            referencedRelation: "cartoes"
            referencedColumns: ["user_id", "id"]
          },
          {
            foreignKeyName: "compromissos_user_id_categoria_id_fkey"
            columns: ["user_id", "categoria_id"]
            isOneToOne: false
            referencedRelation: "categorias"
            referencedColumns: ["user_id", "id"]
          },
        ]
      }
      v_faturas: {
        Row: {
          cartao: string | null
          cartao_cor: string | null
          cartao_id: string | null
          em_aberto: number | null
          fechamento: string | null
          itens: number | null
          paga: boolean | null
          total: number | null
          user_id: string | null
          vencimento: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "compromissos_user_id_cartao_id_fkey"
            columns: ["user_id", "cartao_id"]
            isOneToOne: false
            referencedRelation: "cartoes"
            referencedColumns: ["user_id", "id"]
          },
        ]
      }
      v_parcelas: {
        Row: {
          cartao: string | null
          cartao_id: string | null
          categoria: string | null
          categoria_cor: string | null
          categoria_icone: string | null
          categoria_id: string | null
          compromisso_id: string | null
          conta_recebimento: string | null
          conta_recebimento_cor: string | null
          conta_recebimento_id: string | null
          data_compra: string | null
          descricao: string | null
          forma_pagamento: string | null
          id: string | null
          natureza: string | null
          numero: number | null
          observacao: string | null
          pago_em: string | null
          situacao: string | null
          tipo: string | null
          total_parcelas: number | null
          user_id: string | null
          valor: number | null
          valor_efetivo: number | null
          valor_pago: number | null
          vencimento: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "parcelas_user_id_compromisso_id_fkey"
            columns: ["user_id", "compromisso_id"]
            isOneToOne: false
            referencedRelation: "compromissos"
            referencedColumns: ["user_id", "id"]
          },
          {
            foreignKeyName: "parcelas_user_id_compromisso_id_fkey"
            columns: ["user_id", "compromisso_id"]
            isOneToOne: false
            referencedRelation: "v_compromissos"
            referencedColumns: ["user_id", "id"]
          },
        ]
      }
    }
    Functions: {
      alterar_compromisso: {
        Args: { p: Json; p_a_partir?: string; p_compromisso: string }
        Returns: {
          atualizado_em: string
          cartao_id: string | null
          categoria_id: string | null
          conta_recebimento_id: string | null
          criado_em: string
          data_compra: string
          descricao: string
          dia_vencimento: number
          encerrado_em: string | null
          forma_pagamento: string | null
          id: string
          meses_gerados: number
          natureza: string
          num_parcelas: number | null
          observacao: string | null
          origem: string
          origem_ref: string | null
          parcelas_pagas_antes: number
          primeiro_vencimento: string
          tipo: string
          user_id: string
          valor_parcela: number
          valor_total: number | null
        }
        SetofOptions: {
          from: "*"
          to: "compromissos"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      avisos_pendentes: {
        Args: { p_canal?: string; p_dia?: string }
        Returns: {
          descricao: string
          dias_para_vencer: number
          email: string
          nome: string
          parcela_id: string
          user_id: string
          valor: number
          vencimento: string
          whatsapp: string
        }[]
      }
      balanco_mensal: {
        Args: { p_ate?: string; p_meses?: number }
        Returns: {
          avulsos: number
          divida_fim_mes: number
          entradas: number
          fixas: number
          mes: string
          parcelas: number
          reducao_divida: number
          saidas: number
          saldo: number
          variacao_saidas: number
        }[]
      }
      criar_compromisso: {
        Args: { p: Json }
        Returns: {
          atualizado_em: string
          cartao_id: string | null
          categoria_id: string | null
          conta_recebimento_id: string | null
          criado_em: string
          data_compra: string
          descricao: string
          dia_vencimento: number
          encerrado_em: string | null
          forma_pagamento: string | null
          id: string
          meses_gerados: number
          natureza: string
          num_parcelas: number | null
          observacao: string | null
          origem: string
          origem_ref: string | null
          parcelas_pagas_antes: number
          primeiro_vencimento: string
          tipo: string
          user_id: string
          valor_parcela: number
          valor_total: number | null
        }
        SetofOptions: {
          from: "*"
          to: "compromissos"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      desfazer_pagamento: {
        Args: { p_parcela: string }
        Returns: {
          compromisso_id: string
          criado_em: string
          id: string
          numero: number
          observacao: string | null
          pago_em: string | null
          user_id: string
          valor: number
          valor_pago: number | null
          vencimento: string
        }
        SetofOptions: {
          from: "*"
          to: "parcelas"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      dia_no_mes: { Args: { p_dia: number; p_mes: string }; Returns: string }
      encerrar_fixa: {
        Args: { p_a_partir?: string; p_compromisso: string }
        Returns: {
          atualizado_em: string
          cartao_id: string | null
          categoria_id: string | null
          conta_recebimento_id: string | null
          criado_em: string
          data_compra: string
          descricao: string
          dia_vencimento: number
          encerrado_em: string | null
          forma_pagamento: string | null
          id: string
          meses_gerados: number
          natureza: string
          num_parcelas: number | null
          observacao: string | null
          origem: string
          origem_ref: string | null
          parcelas_pagas_antes: number
          primeiro_vencimento: string
          tipo: string
          user_id: string
          valor_parcela: number
          valor_total: number | null
        }
        SetofOptions: {
          from: "*"
          to: "compromissos"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      fim_mes: { Args: { p: string }; Returns: string }
      fixa_para_parcelada: {
        Args: { p_compromisso: string; p_total: number }
        Returns: {
          atualizado_em: string
          cartao_id: string | null
          categoria_id: string | null
          conta_recebimento_id: string | null
          criado_em: string
          data_compra: string
          descricao: string
          dia_vencimento: number
          encerrado_em: string | null
          forma_pagamento: string | null
          id: string
          meses_gerados: number
          natureza: string
          num_parcelas: number | null
          observacao: string | null
          origem: string
          origem_ref: string | null
          parcelas_pagas_antes: number
          primeiro_vencimento: string
          tipo: string
          user_id: string
          valor_parcela: number
          valor_total: number | null
        }
        SetofOptions: {
          from: "*"
          to: "compromissos"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      garantir_recorrencias: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      garantir_recorrencias_todos: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      gastos_por_categoria: {
        Args: { p_fim: string; p_inicio: string; p_natureza?: string }
        Returns: {
          categoria: string
          categoria_id: string
          cor: string
          icone: string
          percentual: number
          quantidade: number
          total: number
        }[]
      }
      gerar_parcelas: {
        Args: { p_ate?: string; p_compromisso: string }
        Returns: number
      }
      hoje: { Args: Record<PropertyKey, never>; Returns: string }
      horizonte: { Args: Record<PropertyKey, never>; Returns: string }
      inicio_mes: { Args: { p: string }; Returns: string }
      pagar_fatura: {
        Args: { p_cartao: string; p_data?: string; p_vencimento: string }
        Returns: number
      }
      pagar_parcela: {
        Args: { p_data?: string; p_parcela: string; p_valor?: number }
        Returns: {
          compromisso_id: string
          criado_em: string
          id: string
          numero: number
          observacao: string | null
          pago_em: string | null
          user_id: string
          valor: number
          valor_pago: number | null
          vencimento: string
        }
        SetofOptions: {
          from: "*"
          to: "parcelas"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      pagar_parcelas: {
        Args: { p_ids: string[]; p_no_vencimento?: boolean }
        Returns: number
      }
      quitar_compromisso: {
        Args: { p_compromisso: string; p_data?: string }
        Returns: number
      }
      reativar_fixa: {
        Args: { p_compromisso: string }
        Returns: {
          atualizado_em: string
          cartao_id: string | null
          categoria_id: string | null
          conta_recebimento_id: string | null
          criado_em: string
          data_compra: string
          descricao: string
          dia_vencimento: number
          encerrado_em: string | null
          forma_pagamento: string | null
          id: string
          meses_gerados: number
          natureza: string
          num_parcelas: number | null
          observacao: string | null
          origem: string
          origem_ref: string | null
          parcelas_pagas_antes: number
          primeiro_vencimento: string
          tipo: string
          user_id: string
          valor_parcela: number
          valor_total: number | null
        }
        SetofOptions: {
          from: "*"
          to: "compromissos"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      registrar_aviso: {
        Args: { p_canal: string; p_dia?: string; p_parcela: string }
        Returns: undefined
      }
      resumo_mes: { Args: { p_mes?: string }; Returns: Json }
      vencimento_fatura: {
        Args: {
          p_data_compra: string
          p_dia_fechamento: number
          p_dia_vencimento: number
        }
        Returns: string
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

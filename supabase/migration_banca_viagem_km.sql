-- =============================================================================
-- FrotaMaq — alinhamento de colunas para finalizar viagem / KM / ESG
-- Idempotente. Rode no SQL Editor se o schema live ainda não tiver os aliases.
--
-- No projeto atual (aechddecxuvysrgpbord) o banco live já possui:
--   reservas.km_inicial, km_final, km_percorrida (GENERATED), data_resposta
-- O app TypeScript agora grava data_fim + data_resposta e NÃO envia
-- km_percorrido/km_percorrida (coluna gerada).
-- =============================================================================

ALTER TABLE public.reservas
  ADD COLUMN IF NOT EXISTS km_inicial INTEGER,
  ADD COLUMN IF NOT EXISTS km_final INTEGER,
  ADD COLUMN IF NOT EXISTS data_fim TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS data_resposta TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS motivo_recusa TEXT,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

-- Alias canônico (recreate). No live a coluna gerada se chama km_percorrida.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'reservas' AND column_name = 'km_percorrido'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'reservas' AND column_name = 'km_percorrida'
  ) THEN
    ALTER TABLE public.reservas ADD COLUMN km_percorrido INTEGER;
  END IF;
END $$;

ALTER TABLE public.veiculos
  ADD COLUMN IF NOT EXISTS quilometragem_atual INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS km_atual INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS tipo_combustivel TEXT,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

-- Trigger live atualiza veiculos.updated_at e tenta gravar km_percorrido/data_fim.
-- Esta versão só toca colunas que existem nos dois schemas.
CREATE OR REPLACE FUNCTION public.finalizar_viagem_atualizar_veiculo()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_km INTEGER;
BEGIN
  IF NEW.km_final IS NOT NULL
     AND (TG_OP = 'INSERT' OR OLD.km_final IS NULL OR NEW.km_final IS DISTINCT FROM OLD.km_final)
  THEN
    IF NEW.km_inicial IS NULL THEN
      SELECT COALESCE(quilometragem_atual, km_atual, 0) INTO v_km
      FROM public.veiculos WHERE id = NEW.veiculo_id;
      NEW.km_inicial := v_km;
    END IF;

    IF NEW.km_final < NEW.km_inicial THEN
      RAISE EXCEPTION 'km_final (%) não pode ser menor que km_inicial (%)', NEW.km_final, NEW.km_inicial;
    END IF;

    NEW.status := 'CONCLUIDA';

    UPDATE public.veiculos
    SET
      quilometragem_atual = NEW.km_final,
      km_atual = NEW.km_final,
      status = 'DISPONIVEL'
    WHERE id = NEW.veiculo_id
      AND empresa_id = NEW.empresa_id;
  END IF;

  IF NEW.status = 'APROVADO'
     AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM NEW.status)
  THEN
    IF NEW.km_inicial IS NULL THEN
      SELECT COALESCE(quilometragem_atual, km_atual, 0) INTO v_km
      FROM public.veiculos WHERE id = NEW.veiculo_id;
      NEW.km_inicial := v_km;
    END IF;

    UPDATE public.veiculos
    SET status = 'EM_VIAGEM'
    WHERE id = NEW.veiculo_id
      AND empresa_id = NEW.empresa_id;
  END IF;

  RETURN NEW;
END;
$$;

ALTER TABLE public.manutencoes
  ADD COLUMN IF NOT EXISTS valor_total NUMERIC(10, 2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS data_manutencao TIMESTAMPTZ DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS km_atual_veiculo INTEGER,
  ADD COLUMN IF NOT EXISTS pecas_trocadas JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS observacao TEXT,
  ADD COLUMN IF NOT EXISTS anexos JSONB;

DO $$
BEGIN
  ALTER TYPE public.status_reserva ADD VALUE IF NOT EXISTS 'CONCLUIDA';
EXCEPTION
  WHEN undefined_object THEN NULL;
  WHEN duplicate_object THEN NULL;
END $$;

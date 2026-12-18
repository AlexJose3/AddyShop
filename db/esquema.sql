-- =====================================================================
-- Esquema completo de AddyShop (PostgreSQL 16), sin datos.
-- Para una instalación NUEVA: ya incluye las migraciones 002 a 007
-- (las migraciones sirven para actualizar una base que ya existía).
-- Generado con: pg_dump --schema-only --no-owner --no-privileges -n public
-- =====================================================================
--
-- PostgreSQL database dump
--


-- Dumped from database version 16.15 (Debian 16.15-1.pgdg13+2)
-- Dumped by pg_dump version 16.15 (Debian 16.15-1.pgdg13+2)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: public; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA IF NOT EXISTS public;


--
-- Name: registrar_seguimiento(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.registrar_seguimiento() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        INSERT INTO pedido_seguimiento (pedido_id, estado) VALUES (NEW.id, 'recibido');
        IF NEW.estado <> 'pendiente' THEN
            INSERT INTO pedido_seguimiento (pedido_id, estado) VALUES (NEW.id, NEW.estado);
        END IF;
    ELSE
        IF NEW.estado IS DISTINCT FROM OLD.estado THEN
            INSERT INTO pedido_seguimiento (pedido_id, estado) VALUES (NEW.id, NEW.estado);
        END IF;
        IF NEW.estado_envio IS DISTINCT FROM OLD.estado_envio AND NEW.estado_envio IS NOT NULL THEN
            INSERT INTO pedido_seguimiento (pedido_id, estado) VALUES (NEW.id, NEW.estado_envio);
        END IF;
    END IF;
    RETURN NULL;
END $$;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: pedido_detalles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pedido_detalles (
    id integer NOT NULL,
    pedido_id integer NOT NULL,
    producto_id integer NOT NULL,
    talla text NOT NULL,
    cantidad integer NOT NULL,
    precio numeric(12,2) NOT NULL,
    CONSTRAINT pedido_detalles_cantidad_check CHECK ((cantidad > 0)),
    CONSTRAINT pedido_detalles_precio_check CHECK ((precio >= (0)::numeric)),
    CONSTRAINT pedido_detalles_talla_check CHECK ((talla = ANY (ARRAY['XS'::text, 'S'::text, 'M'::text, 'L'::text, 'XL'::text, 'XXL'::text])))
);


--
-- Name: pedido_detalles_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.pedido_detalles ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.pedido_detalles_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: pedido_seguimiento; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pedido_seguimiento (
    id integer NOT NULL,
    pedido_id integer NOT NULL,
    estado text NOT NULL,
    creado_en timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: pedido_seguimiento_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.pedido_seguimiento ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.pedido_seguimiento_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: pedidos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pedidos (
    id integer NOT NULL,
    usuario_id integer NOT NULL,
    wompi_referencia character varying(100),
    wompi_transaccion_id character varying(100),
    total numeric(12,2) NOT NULL,
    nombre_envio character varying(150),
    direccion_envio character varying(255),
    ciudad_envio character varying(100),
    codigo_postal character varying(20),
    telefono_envio character varying(30),
    fecha timestamp with time zone DEFAULT now() NOT NULL,
    pago_confirmado_en timestamp with time zone,
    estado text DEFAULT 'pendiente'::text NOT NULL,
    estado_envio text,
    transportadora character varying(60),
    numero_guia character varying(60),
    aviso_envio_en timestamp with time zone,
    cancelado_en timestamp with time zone,
    motivo_cancelacion text,
    CONSTRAINT pedidos_estado_check CHECK ((estado = ANY (ARRAY['pendiente'::text, 'pagado'::text, 'fallido'::text, 'cancelado'::text]))),
    CONSTRAINT pedidos_estado_envio_check CHECK ((estado_envio = ANY (ARRAY['preparando'::text, 'enviado'::text, 'entregado'::text]))),
    CONSTRAINT pedidos_motivo_cancelacion_check CHECK ((motivo_cancelacion = 'sin_pago'::text)),
    CONSTRAINT pedidos_total_check CHECK ((total >= (0)::numeric))
);


--
-- Name: pedidos_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.pedidos ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.pedidos_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: producto_medidas; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.producto_medidas (
    id integer NOT NULL,
    producto_id integer NOT NULL,
    talla text NOT NULL,
    busto numeric(4,1),
    cintura numeric(4,1),
    cadera numeric(4,1),
    largo numeric(4,1),
    CONSTRAINT producto_medidas_busto_check CHECK (((busto > (0)::numeric) AND (busto <= (300)::numeric))),
    CONSTRAINT producto_medidas_cadera_check CHECK (((cadera > (0)::numeric) AND (cadera <= (300)::numeric))),
    CONSTRAINT producto_medidas_check CHECK ((COALESCE(busto, cintura, cadera, largo) IS NOT NULL)),
    CONSTRAINT producto_medidas_cintura_check CHECK (((cintura > (0)::numeric) AND (cintura <= (300)::numeric))),
    CONSTRAINT producto_medidas_largo_check CHECK (((largo > (0)::numeric) AND (largo <= (300)::numeric)))
);


--
-- Name: producto_medidas_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.producto_medidas ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.producto_medidas_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: producto_tallas; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.producto_tallas (
    producto_id integer NOT NULL,
    talla text NOT NULL,
    CONSTRAINT producto_tallas_talla_check CHECK ((talla = ANY (ARRAY['XS'::text, 'S'::text, 'M'::text, 'L'::text, 'XL'::text, 'XXL'::text])))
);


--
-- Name: productos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.productos (
    id integer NOT NULL,
    nombre character varying(255) NOT NULL,
    categoria character varying(100) NOT NULL,
    color character varying(50),
    stock integer DEFAULT 0 NOT NULL,
    precio numeric(12,2) NOT NULL,
    precio_anterior numeric(12,2),
    destacado boolean DEFAULT false NOT NULL,
    estado text DEFAULT 'activo'::text NOT NULL,
    descripcion text,
    imagen character varying(255) NOT NULL,
    nota_ajuste character varying(255),
    CONSTRAINT productos_estado_check CHECK ((estado = ANY (ARRAY['activo'::text, 'inactivo'::text]))),
    CONSTRAINT productos_precio_anterior_check CHECK ((precio_anterior >= (0)::numeric)),
    CONSTRAINT productos_precio_check CHECK ((precio >= (0)::numeric)),
    CONSTRAINT productos_stock_check CHECK ((stock >= 0))
);


--
-- Name: productos_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.productos ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.productos_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: tokens_usuario; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tokens_usuario (
    id integer NOT NULL,
    usuario_id integer NOT NULL,
    tipo text NOT NULL,
    token_hash character(64) NOT NULL,
    expira_en timestamp with time zone NOT NULL,
    usado_en timestamp with time zone,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT tokens_usuario_tipo_check CHECK ((tipo = ANY (ARRAY['verificacion_email'::text, 'reset_password'::text])))
);


--
-- Name: tokens_usuario_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.tokens_usuario ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.tokens_usuario_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: users; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.users (
    id integer NOT NULL,
    username character varying(100) NOT NULL,
    email character varying(150) NOT NULL,
    phone character varying(20),
    password character varying(255),
    reset_token character varying(255),
    reset_expiry timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    rol text DEFAULT 'usuario'::text NOT NULL,
    verification_token character varying(255),
    verified boolean DEFAULT false NOT NULL,
    google_id character varying(255),
    facebook_id character varying(255),
    politica_version text,
    politica_aceptada_en timestamp with time zone,
    CONSTRAINT users_rol_check CHECK ((rol = ANY (ARRAY['admin'::text, 'usuario'::text])))
);


--
-- Name: users_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.users ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.users_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: pedido_detalles pedido_detalles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pedido_detalles
    ADD CONSTRAINT pedido_detalles_pkey PRIMARY KEY (id);


--
-- Name: pedido_seguimiento pedido_seguimiento_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pedido_seguimiento
    ADD CONSTRAINT pedido_seguimiento_pkey PRIMARY KEY (id);


--
-- Name: pedidos pedidos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pedidos
    ADD CONSTRAINT pedidos_pkey PRIMARY KEY (id);


--
-- Name: pedidos pedidos_wompi_referencia_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pedidos
    ADD CONSTRAINT pedidos_wompi_referencia_key UNIQUE (wompi_referencia);


--
-- Name: pedidos pedidos_wompi_transaccion_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pedidos
    ADD CONSTRAINT pedidos_wompi_transaccion_id_key UNIQUE (wompi_transaccion_id);


--
-- Name: producto_medidas producto_medidas_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.producto_medidas
    ADD CONSTRAINT producto_medidas_pkey PRIMARY KEY (id);


--
-- Name: producto_medidas producto_medidas_producto_id_talla_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.producto_medidas
    ADD CONSTRAINT producto_medidas_producto_id_talla_key UNIQUE (producto_id, talla);


--
-- Name: producto_tallas producto_tallas_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.producto_tallas
    ADD CONSTRAINT producto_tallas_pkey PRIMARY KEY (producto_id, talla);


--
-- Name: productos productos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.productos
    ADD CONSTRAINT productos_pkey PRIMARY KEY (id);


--
-- Name: tokens_usuario tokens_usuario_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tokens_usuario
    ADD CONSTRAINT tokens_usuario_pkey PRIMARY KEY (id);


--
-- Name: tokens_usuario tokens_usuario_token_hash_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tokens_usuario
    ADD CONSTRAINT tokens_usuario_token_hash_key UNIQUE (token_hash);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: detalles_pedido_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX detalles_pedido_idx ON public.pedido_detalles USING btree (pedido_id);


--
-- Name: idx_pedidos_pendientes; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_pedidos_pendientes ON public.pedidos USING btree (fecha) WHERE (estado = 'pendiente'::text);


--
-- Name: idx_seguimiento_pedido; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_seguimiento_pedido ON public.pedido_seguimiento USING btree (pedido_id, creado_en);


--
-- Name: idx_tokens_usuario; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_tokens_usuario ON public.tokens_usuario USING btree (usuario_id, tipo);


--
-- Name: pedidos_usuario_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pedidos_usuario_idx ON public.pedidos USING btree (usuario_id);


--
-- Name: users_email_uq; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX users_email_uq ON public.users USING btree (lower((email)::text));


--
-- Name: users_facebook_uq; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX users_facebook_uq ON public.users USING btree (facebook_id) WHERE (facebook_id IS NOT NULL);


--
-- Name: users_google_uq; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX users_google_uq ON public.users USING btree (google_id) WHERE (google_id IS NOT NULL);


--
-- Name: users_phone_uq; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX users_phone_uq ON public.users USING btree (phone) WHERE (phone IS NOT NULL);


--
-- Name: pedidos trg_seguimiento; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_seguimiento AFTER INSERT OR UPDATE OF estado, estado_envio ON public.pedidos FOR EACH ROW EXECUTE FUNCTION public.registrar_seguimiento();


--
-- Name: pedido_detalles pedido_detalles_pedido_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pedido_detalles
    ADD CONSTRAINT pedido_detalles_pedido_id_fkey FOREIGN KEY (pedido_id) REFERENCES public.pedidos(id) ON DELETE CASCADE;


--
-- Name: pedido_detalles pedido_detalles_producto_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pedido_detalles
    ADD CONSTRAINT pedido_detalles_producto_id_fkey FOREIGN KEY (producto_id) REFERENCES public.productos(id) ON DELETE RESTRICT;


--
-- Name: pedido_seguimiento pedido_seguimiento_pedido_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pedido_seguimiento
    ADD CONSTRAINT pedido_seguimiento_pedido_id_fkey FOREIGN KEY (pedido_id) REFERENCES public.pedidos(id) ON DELETE CASCADE;


--
-- Name: pedidos pedidos_usuario_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pedidos
    ADD CONSTRAINT pedidos_usuario_id_fkey FOREIGN KEY (usuario_id) REFERENCES public.users(id) ON DELETE RESTRICT;


--
-- Name: producto_medidas producto_medidas_producto_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.producto_medidas
    ADD CONSTRAINT producto_medidas_producto_id_fkey FOREIGN KEY (producto_id) REFERENCES public.productos(id) ON DELETE CASCADE;


--
-- Name: producto_medidas producto_medidas_producto_id_talla_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.producto_medidas
    ADD CONSTRAINT producto_medidas_producto_id_talla_fkey FOREIGN KEY (producto_id, talla) REFERENCES public.producto_tallas(producto_id, talla) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED;


--
-- Name: producto_tallas producto_tallas_producto_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.producto_tallas
    ADD CONSTRAINT producto_tallas_producto_id_fkey FOREIGN KEY (producto_id) REFERENCES public.productos(id) ON DELETE CASCADE;


--
-- Name: tokens_usuario tokens_usuario_usuario_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tokens_usuario
    ADD CONSTRAINT tokens_usuario_usuario_id_fkey FOREIGN KEY (usuario_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- PostgreSQL database dump complete
--



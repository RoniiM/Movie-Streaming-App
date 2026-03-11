--
-- PostgreSQL database dump
--

\restrict jlRdTyRJ68ikIhqTsf6lXkMzEdbqH31rjIemFAk1IS8it7mFBJGHtzup26Cm7Zc

-- Dumped from database version 18.0 (Debian 18.0-1.pgdg13+3)
-- Dumped by pg_dump version 18.0 (Debian 18.0-1.pgdg13+3)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: mubi; Type: DATABASE; Schema: -; Owner: postgres
--

CREATE DATABASE mubi WITH TEMPLATE = template0 ENCODING = 'UTF8' LOCALE_PROVIDER = libc LOCALE = 'en_US.utf8';


ALTER DATABASE mubi OWNER TO postgres;

\unrestrict jlRdTyRJ68ikIhqTsf6lXkMzEdbqH31rjIemFAk1IS8it7mFBJGHtzup26Cm7Zc
\connect mubi
\restrict jlRdTyRJ68ikIhqTsf6lXkMzEdbqH31rjIemFAk1IS8it7mFBJGHtzup26Cm7Zc

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: cancel_subscription(integer); Type: PROCEDURE; Schema: public; Owner: postgres
--

CREATE PROCEDURE public.cancel_subscription(IN p_user_id integer)
    LANGUAGE plpgsql
    AS $$
BEGIN
    -- Check if subscription exists
    IF NOT EXISTS (SELECT 1 FROM subscription WHERE user_id = p_user_id) THEN
        RAISE EXCEPTION 'No subscription found for user %', p_user_id;
    END IF;
    
    -- Cancel subscription
    UPDATE subscription
    SET 
        status = 'canceled',
        renew_on = NULL
    WHERE user_id = p_user_id;
    
    RAISE NOTICE 'Subscription canceled for user %', p_user_id;
END;
$$;


ALTER PROCEDURE public.cancel_subscription(IN p_user_id integer) OWNER TO postgres;

--
-- Name: expire_old_subscriptions(); Type: PROCEDURE; Schema: public; Owner: postgres
--

CREATE PROCEDURE public.expire_old_subscriptions()
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_count INTEGER;
BEGIN
    -- Update expired active subscriptions to payment_due
    UPDATE subscription
    SET status = 'payment_due'
    WHERE status = 'active' 
    AND end_date < CURRENT_DATE;
    
    GET DIAGNOSTICS v_count = ROW_COUNT;
    RAISE NOTICE 'Expired % subscriptions', v_count;
END;
$$;


ALTER PROCEDURE public.expire_old_subscriptions() OWNER TO postgres;

--
-- Name: get_current_month_revenue(); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.get_current_month_revenue() RETURNS numeric
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_current_month INTEGER;
    v_current_year INTEGER;
BEGIN
    v_current_month := EXTRACT(MONTH FROM CURRENT_DATE);
    v_current_year := EXTRACT(YEAR FROM CURRENT_DATE);
    
    RETURN get_monthly_revenue(v_current_month, v_current_year);
END;
$$;


ALTER FUNCTION public.get_current_month_revenue() OWNER TO postgres;

--
-- Name: get_monthly_revenue(integer, integer); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.get_monthly_revenue(p_month integer, p_year integer) RETURNS numeric
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_total_revenue NUMERIC(12,2);
    v_start_date DATE;
    v_end_date DATE;
BEGIN
    -- Validate month
    IF p_month < 1 OR p_month > 12 THEN
        RAISE EXCEPTION 'Invalid month: %. Must be between 1 and 12', p_month;
    END IF;
    
    -- Calculate date range for the month
    v_start_date := make_date(p_year, p_month, 1);
    v_end_date := (v_start_date + INTERVAL '1 month' - INTERVAL '1 day')::DATE;
    
    -- Calculate revenue from subscriptions active during this month
    SELECT COALESCE(SUM(
        CASE 
            -- Monthly subscriptions: count if active during the month
            WHEN s.billing_period = 'month' AND s.status = 'active' 
                AND s.start_date <= v_end_date 
                AND (s.end_date IS NULL OR s.end_date >= v_start_date)
            THEN s.price
            
            -- Yearly subscriptions: switch rate to monthly amount if active
            WHEN s.billing_period = 'year' AND s.status = 'active'
                AND s.start_date <= v_end_date 
                AND (s.end_date IS NULL OR s.end_date >= v_start_date)
            THEN s.price / 12.0
            
            ELSE 0
        END
    ), 0)
    INTO v_total_revenue
    FROM subscription s;
    
    RETURN v_total_revenue;
END;
$$;


ALTER FUNCTION public.get_monthly_revenue(p_month integer, p_year integer) OWNER TO postgres;

--
-- Name: get_subscription_days_remaining(integer); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.get_subscription_days_remaining(p_user_id integer) RETURNS integer
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_days INTEGER;
BEGIN
    SELECT (s.end_date - CURRENT_DATE)
    INTO v_days
    FROM subscription s
    WHERE s.user_id = p_user_id;
    
	IF NOT FOUND THEN
	RAISE EXCEPTION 'User with ID % not found.',p_user_id;
	END IF;
	
	IF v_days < 0 THEN
	RAISE EXCEPTION 'Subscription Expired!';
	END IF;
	
    RETURN v_days;
END;
$$;


ALTER FUNCTION public.get_subscription_days_remaining(p_user_id integer) OWNER TO postgres;

--
-- Name: get_user_age(integer); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.get_user_age(p_user_id integer) RETURNS integer
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_age INTEGER;
BEGIN
    SELECT EXTRACT(YEAR FROM AGE(CURRENT_DATE, dob))
    INTO v_age
    FROM "USER"
    WHERE user_id = p_user_id;
	
	IF NOT FOUND THEN
	RAISE EXCEPTION 'User with ID % not found',p_user_id;
	END IF;
    
    RETURN v_age;
END;
$$;


ALTER FUNCTION public.get_user_age(p_user_id integer) OWNER TO postgres;

--
-- Name: is_subscription_active(integer); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.is_subscription_active(p_user_id integer) RETURNS boolean
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_is_active BOOLEAN;
BEGIN
    SELECT s.status = 'active' AND s.end_date >= CURRENT_DATE
    INTO v_is_active
    FROM subscription s
    WHERE s.user_id = p_user_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'No subscription found for this user';
    END IF;

    RETURN v_is_active;
END;
$$;


ALTER FUNCTION public.is_subscription_active(p_user_id integer) OWNER TO postgres;

--
-- Name: renew_subscription(integer); Type: PROCEDURE; Schema: public; Owner: postgres
--

CREATE PROCEDURE public.renew_subscription(IN p_user_id integer)
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_billing_period VARCHAR(10);
    v_new_end_date DATE;
BEGIN
    -- Get billing period
    SELECT billing_period INTO v_billing_period
    FROM subscription
    WHERE user_id = p_user_id;
    
    -- Check if subscription exists
    IF NOT FOUND THEN
        RAISE EXCEPTION 'No subscription found for user %', p_user_id;
    END IF;
    
    -- Calculate new end date
    IF v_billing_period = 'month' THEN
        v_new_end_date := CURRENT_DATE + INTERVAL '1 month';
    ELSE
        v_new_end_date := CURRENT_DATE + INTERVAL '1 year';
    END IF;
    
    -- Update subscription
    UPDATE subscription
    SET 
        status = 'active',
        start_date = CURRENT_DATE,
        end_date = v_new_end_date,
        renew_on = v_new_end_date + INTERVAL '1 day'
    WHERE user_id = p_user_id;
    
    RAISE NOTICE 'Subscription renewed for user %. New end date: %', p_user_id, v_new_end_date;
END;
$$;


ALTER PROCEDURE public.renew_subscription(IN p_user_id integer) OWNER TO postgres;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: USER; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."USER" (
    user_id integer NOT NULL,
    email character varying(200) NOT NULL,
    pass character varying(200) NOT NULL,
    country_code character(2),
    dob date NOT NULL,
    created_at timestamp(0) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    status character varying(20) DEFAULT 'active'::character varying NOT NULL,
    first_name character varying(100),
    last_name character varying(100),
    CONSTRAINT "USER_status_check" CHECK (((status)::text = ANY (ARRAY['active'::text, 'disabled'::text, 'deleted'::text])))
);


ALTER TABLE public."USER" OWNER TO postgres;

--
-- Name: USER_user_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

ALTER TABLE public."USER" ALTER COLUMN user_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public."USER_user_id_seq"
    START WITH 1000
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: country; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.country (
    country_code character(2) NOT NULL,
    name character varying(100) NOT NULL,
    region character varying(100)
);


ALTER TABLE public.country OWNER TO postgres;

--
-- Name: department; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.department (
    department_id integer NOT NULL,
    name character varying(120) NOT NULL
);


ALTER TABLE public.department OWNER TO postgres;

--
-- Name: department_department_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

ALTER TABLE public.department ALTER COLUMN department_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.department_department_id_seq
    START WITH 70
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: device; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.device (
    device_id integer NOT NULL,
    user_id integer NOT NULL,
    device_type character varying(60) NOT NULL
);


ALTER TABLE public.device OWNER TO postgres;

--
-- Name: device_device_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

ALTER TABLE public.device ALTER COLUMN device_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.device_device_id_seq
    START WITH 40
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: film; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.film (
    film_id integer NOT NULL,
    title character varying(200) NOT NULL,
    release_year integer,
    runtime_min integer,
    synopsis text,
    age_rating character varying(20),
    custom_poster_path text,
    custom_backdrop_path text,
    tmdb_id integer,
    date_added timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT film_release_year_check CHECK (((release_year >= 1900) AND (release_year <= 2030))),
    CONSTRAINT film_runtime_min_check CHECK ((runtime_min > 0))
);


ALTER TABLE public.film OWNER TO postgres;

--
-- Name: COLUMN film.custom_poster_path; Type: COMMENT; Schema: public; Owner: postgres
--

COMMENT ON COLUMN public.film.custom_poster_path IS 'Custom selected poster path from TMDB (overrides default)';


--
-- Name: COLUMN film.custom_backdrop_path; Type: COMMENT; Schema: public; Owner: postgres
--

COMMENT ON COLUMN public.film.custom_backdrop_path IS 'Custom selected backdrop path from TMDB (overrides default)';


--
-- Name: COLUMN film.tmdb_id; Type: COMMENT; Schema: public; Owner: postgres
--

COMMENT ON COLUMN public.film.tmdb_id IS 'TMDB movie ID for fetching additional images';


--
-- Name: film_film_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

ALTER TABLE public.film ALTER COLUMN film_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.film_film_id_seq
    START WITH 300
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: film_genre; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.film_genre (
    film_id integer NOT NULL,
    genre_id integer NOT NULL
);


ALTER TABLE public.film_genre OWNER TO postgres;

--
-- Name: film_restriction; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.film_restriction (
    restriction_id integer NOT NULL,
    film_id integer NOT NULL,
    restriction_type character varying(20) NOT NULL,
    min_age integer,
    country_code character(2),
    start_date date,
    end_date date,
    reason_note text,
    CONSTRAINT film_restriction_check CHECK (((start_date IS NULL) OR (end_date IS NULL) OR (start_date <= end_date))),
    CONSTRAINT film_restriction_check1 CHECK (((((restriction_type)::text = 'AGE'::text) AND (min_age IS NOT NULL) AND (country_code IS NULL)) OR (((restriction_type)::text = 'COUNTRY'::text) AND (country_code IS NOT NULL) AND (min_age IS NULL)))),
    CONSTRAINT film_restriction_restriction_type_check CHECK (((restriction_type)::text = ANY (ARRAY['AGE'::text, 'COUNTRY'::text])))
);


ALTER TABLE public.film_restriction OWNER TO postgres;

--
-- Name: film_restriction_restriction_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

ALTER TABLE public.film_restriction ALTER COLUMN restriction_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.film_restriction_restriction_id_seq
    START WITH 10
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: genre; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.genre (
    genre_id integer NOT NULL,
    name character varying(80) NOT NULL
);


ALTER TABLE public.genre OWNER TO postgres;

--
-- Name: genre_genre_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

ALTER TABLE public.genre ALTER COLUMN genre_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.genre_genre_id_seq
    START WITH 100
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: review; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.review (
    review_id integer NOT NULL,
    user_id integer NOT NULL,
    film_id integer NOT NULL,
    rating integer NOT NULL,
    review_text text,
    created_at timestamp(0) without time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT review_rating_check CHECK (((rating >= 1) AND (rating <= 5)))
);


ALTER TABLE public.review OWNER TO postgres;

--
-- Name: review_review_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

ALTER TABLE public.review ALTER COLUMN review_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.review_review_id_seq
    START WITH 60
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: staff; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.staff (
    staff_id integer NOT NULL,
    department_id integer NOT NULL,
    name character varying(150) NOT NULL,
    email character varying(254),
    role_title character varying(120)
);


ALTER TABLE public.staff OWNER TO postgres;

--
-- Name: staff_staff_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

ALTER TABLE public.staff ALTER COLUMN staff_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.staff_staff_id_seq
    START WITH 80
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: subscription; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.subscription (
    subscription_id integer NOT NULL,
    user_id integer NOT NULL,
    status character varying(20) DEFAULT 'active'::character varying NOT NULL,
    price numeric(10,2) NOT NULL,
    billing_period character varying(10) NOT NULL,
    start_date date DEFAULT CURRENT_DATE NOT NULL,
    end_date date,
    renew_on date,
    CONSTRAINT subscription_billing_period_check CHECK (((billing_period)::text = ANY (ARRAY['month'::text, 'year'::text]))),
    CONSTRAINT subscription_price_check CHECK ((price >= (0)::numeric)),
    CONSTRAINT subscription_status_check CHECK (((status)::text = ANY (ARRAY['active'::text, 'canceled'::text, 'payment_due'::text])))
);


ALTER TABLE public.subscription OWNER TO postgres;

--
-- Name: subscription_subscription_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

ALTER TABLE public.subscription ALTER COLUMN subscription_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.subscription_subscription_id_seq
    START WITH 30
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: viewing; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.viewing (
    viewing_id integer NOT NULL,
    user_id integer NOT NULL,
    film_id integer NOT NULL,
    device_id integer,
    started_at timestamp(0) without time zone DEFAULT CURRENT_TIMESTAMP,
    completed_at timestamp(0) without time zone
);


ALTER TABLE public.viewing OWNER TO postgres;

--
-- Name: viewing_viewing_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

ALTER TABLE public.viewing ALTER COLUMN viewing_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.viewing_viewing_id_seq
    START WITH 50
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: vw_film_country_status; Type: VIEW; Schema: public; Owner: postgres
--

CREATE VIEW public.vw_film_country_status AS
 SELECT c.country_code,
    c.name AS country_name,
    f.film_id,
    f.title,
        CASE
            WHEN (EXISTS ( SELECT 1
               FROM public.film_restriction fr
              WHERE ((fr.film_id = f.film_id) AND ((fr.restriction_type)::text = 'COUNTRY'::text) AND (fr.country_code = c.country_code) AND ((fr.start_date IS NULL) OR (fr.start_date <= CURRENT_DATE)) AND ((fr.end_date IS NULL) OR (fr.end_date >= CURRENT_DATE))))) THEN false
            ELSE true
        END AS allowed
   FROM (public.country c
     CROSS JOIN public.film f);


ALTER VIEW public.vw_film_country_status OWNER TO postgres;

--
-- Name: vw_film_info; Type: VIEW; Schema: public; Owner: postgres
--

CREATE VIEW public.vw_film_info AS
 SELECT f.film_id,
    f.title,
    f.release_year,
    f.age_rating,
    COALESCE(string_agg(DISTINCT (g.name)::text, ', '::text ORDER BY (g.name)::text), ''::text) AS genres,
    COALESCE(count(DISTINCT v.viewing_id), (0)::bigint) AS watched_count,
    COALESCE(round(avg(r.rating), 2), NULL::numeric) AS average_rating
   FROM ((((public.film f
     LEFT JOIN public.film_genre fg ON ((fg.film_id = f.film_id)))
     LEFT JOIN public.genre g ON ((g.genre_id = fg.genre_id)))
     LEFT JOIN public.viewing v ON (((v.film_id = f.film_id) AND (v.completed_at IS NOT NULL))))
     LEFT JOIN public.review r ON ((r.film_id = f.film_id)))
  GROUP BY f.film_id, f.title, f.release_year, f.age_rating
  ORDER BY f.film_id;


ALTER VIEW public.vw_film_info OWNER TO postgres;

--
-- Name: vw_user_film_stat; Type: VIEW; Schema: public; Owner: postgres
--

CREATE VIEW public.vw_user_film_stat AS
 SELECT u.user_id,
    u.email,
    f.title,
    f.release_year,
    v.completed_at,
    r.rating,
    r.review_text
   FROM public."USER" u,
    public.film f,
    public.viewing v,
    public.review r
  WHERE ((f.film_id = v.film_id) AND (v.user_id = u.user_id) AND (r.film_id = f.film_id) AND (r.user_id = u.user_id));


ALTER VIEW public.vw_user_film_stat OWNER TO postgres;

--
-- Name: vw_users_public; Type: VIEW; Schema: public; Owner: postgres
--

CREATE VIEW public.vw_users_public AS
 SELECT user_id,
    first_name,
    last_name,
    email,
    country_code,
    created_at,
    status
   FROM public."USER" u;


ALTER VIEW public.vw_users_public OWNER TO postgres;

--
-- Name: watchlist; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.watchlist (
    user_id integer NOT NULL,
    film_id integer NOT NULL,
    added_at timestamp(0) without time zone DEFAULT CURRENT_TIMESTAMP
);


ALTER TABLE public.watchlist OWNER TO postgres;

--
-- Data for Name: USER; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."USER" (user_id, email, pass, country_code, dob, created_at, status, first_name, last_name) FROM stdin;
1000	sarah.williams@gmail.com	$2b$10$pOAGjaNQOs3x4xiTB0/vnOvagDW44hvRC6VRUb5u3EJspMFajotfW	US	1995-03-15	2024-01-10 10:00:00	active	Sarah	Williams
1001	mike.chen@gmail.com	$2b$10$pOAGjaNQOs3x4xiTB0/vnOvagDW44hvRC6VRUb5u3EJspMFajotfW	CA	1988-07-22	2024-01-15 14:30:00	active	Mike	Chen
1002	emma.garcia@gmail.com	$2b$10$pOAGjaNQOs3x4xiTB0/vnOvagDW44hvRC6VRUb5u3EJspMFajotfW	ES	1992-11-08	2024-02-01 09:15:00	active	Emma	Garcia
1003	lucas.silva@gmail.com	$2b$10$pOAGjaNQOs3x4xiTB0/vnOvagDW44hvRC6VRUb5u3EJspMFajotfW	BR	1990-05-30	2024-02-10 11:45:00	active	Lucas	Silva
1004	yuki.tanaka@gmail.com	$2b$10$pOAGjaNQOs3x4xiTB0/vnOvagDW44hvRC6VRUb5u3EJspMFajotfW	JP	1998-09-12	2024-02-20 16:20:00	active	Yuki	Tanaka
1005	olivia.brown@gmail.com	$2b$10$pOAGjaNQOs3x4xiTB0/vnOvagDW44hvRC6VRUb5u3EJspMFajotfW	AU	1985-12-25	2024-03-01 08:00:00	active	Olivia	Brown
1006	ahmed.hassan@gmail.com	$2b$10$pOAGjaNQOs3x4xiTB0/vnOvagDW44hvRC6VRUb5u3EJspMFajotfW	EG	1993-04-18	2024-03-05 13:30:00	active	Ahmed	Hassan
1007	sophia.mueller@gmail.com	$2b$10$pOAGjaNQOs3x4xiTB0/vnOvagDW44hvRC6VRUb5u3EJspMFajotfW	DE	1997-08-07	2024-03-10 10:15:00	active	Sophia	Mueller
1008	david.kim@gmail.com	$2b$10$pOAGjaNQOs3x4xiTB0/vnOvagDW44hvRC6VRUb5u3EJspMFajotfW	KR	1991-02-14	2024-03-15 15:45:00	active	David	Kim
1009	isabella.rossi@gmail.com	$2b$10$pOAGjaNQOs3x4xiTB0/vnOvagDW44hvRC6VRUb5u3EJspMFajotfW	IT	1989-06-20	2024-03-20 12:00:00	active	Isabella	Rossi
1010	noah.martin@gmail.com	$2b$10$pOAGjaNQOs3x4xiTB0/vnOvagDW44hvRC6VRUb5u3EJspMFajotfW	FR	2010-01-05	2024-03-25 09:30:00	active	Noah	Martin
1011	ava.taylor@gmail.com	$2b$10$pOAGjaNQOs3x4xiTB0/vnOvagDW44hvRC6VRUb5u3EJspMFajotfW	GB	2008-03-12	2024-04-01 14:00:00	active	Ava	Taylor
1012	liam.johnson@gmail.com	$2b$10$pOAGjaNQOs3x4xiTB0/vnOvagDW44hvRC6VRUb5u3EJspMFajotfW	NZ	1994-10-28	2024-04-05 11:20:00	disabled	Liam	Johnson
1013	maria.lopez@gmail.com	$2b$10$pOAGjaNQOs3x4xiTB0/vnOvagDW44hvRC6VRUb5u3EJspMFajotfW	MX	1987-07-15	2024-04-10 16:45:00	active	Maria	Lopez
1014	omar.ali@gmail.com	$2b$10$pOAGjaNQOs3x4xiTB0/vnOvagDW44hvRC6VRUb5u3EJspMFajotfW	SA	1996-12-03	2024-04-15 10:00:00	active	Omar	Ali
1015	julia.anderson@gmail.com	$2b$10$pOAGjaNQOs3x4xiTB0/vnOvagDW44hvRC6VRUb5u3EJspMFajotfW	SE	1993-05-20	2024-04-20 09:00:00	active	Julia	Anderson
1016	henrik.larsen@gmail.com	$2b$10$pOAGjaNQOs3x4xiTB0/vnOvagDW44hvRC6VRUb5u3EJspMFajotfW	DK	1986-11-15	2024-04-25 11:30:00	active	Henrik	Larsen
1017	clara.dubois@gmail.com	$2b$10$pOAGjaNQOs3x4xiTB0/vnOvagDW44hvRC6VRUb5u3EJspMFajotfW	FR	1999-02-08	2024-05-01 14:15:00	active	Clara	Dubois
1018	marco.bianchi@gmail.com	$2b$10$pOAGjaNQOs3x4xiTB0/vnOvagDW44hvRC6VRUb5u3EJspMFajotfW	IT	1991-08-30	2024-05-05 16:45:00	active	Marco	Bianchi
1019	lisa.wagner@gmail.com	$2b$10$pOAGjaNQOs3x4xiTB0/vnOvagDW44hvRC6VRUb5u3EJspMFajotfW	DE	1994-04-12	2024-05-10 10:20:00	active	Lisa	Wagner
1020	james.brown@gmail.com	$2b$10$pOAGjaNQOs3x4xiTB0/vnOvagDW44hvRC6VRUb5u3EJspMFajotfW	US	1988-09-25	2024-05-15 13:00:00	active	James	Brown
1021	anna.kowalski@gmail.com	$2b$10$pOAGjaNQOs3x4xiTB0/vnOvagDW44hvRC6VRUb5u3EJspMFajotfW	PL	1996-07-18	2024-05-20 08:30:00	active	Anna	Kowalski
1022	diego.martinez@gmail.com	$2b$10$pOAGjaNQOs3x4xiTB0/vnOvagDW44hvRC6VRUb5u3EJspMFajotfW	ES	1990-12-05	2024-05-25 15:45:00	active	Diego	Martinez
1023	mei.zhang@gmail.com	$2b$10$pOAGjaNQOs3x4xiTB0/vnOvagDW44hvRC6VRUb5u3EJspMFajotfW	CN	1992-03-22	2024-06-01 12:15:00	active	Mei	Zhang
1024	oliver.smith@gmail.com	$2b$10$pOAGjaNQOs3x4xiTB0/vnOvagDW44hvRC6VRUb5u3EJspMFajotfW	GB	1995-06-14	2024-06-05 09:45:00	active	Oliver	Smith
1025	petra.novak@gmail.com	$2b$10$pOAGjaNQOs3x4xiTB0/vnOvagDW44hvRC6VRUb5u3EJspMFajotfW	CZ	1989-10-30	2024-06-10 11:00:00	active	Petra	Novak
1026	raj.patel@gmail.com	$2b$10$pOAGjaNQOs3x4xiTB0/vnOvagDW44hvRC6VRUb5u3EJspMFajotfW	IN	1987-01-17	2024-06-15 14:30:00	active	Raj	Patel
1027	sophie.leclerc@gmail.com	$2b$10$pOAGjaNQOs3x4xiTB0/vnOvagDW44hvRC6VRUb5u3EJspMFajotfW	CA	1998-05-09	2024-06-20 16:00:00	active	Sophie	Leclerc
1028	antonio.santos@gmail.com	$2b$10$pOAGjaNQOs3x4xiTB0/vnOvagDW44hvRC6VRUb5u3EJspMFajotfW	PT	1993-11-28	2024-06-25 10:45:00	active	Antonio	Santos
1029	elena.popescu@gmail.com	$2b$10$pOAGjaNQOs3x4xiTB0/vnOvagDW44hvRC6VRUb5u3EJspMFajotfW	RO	1991-08-16	2024-07-01 13:20:00	active	Elena	Popescu
1030	thomas.wilson@gmail.com	$2b$10$pOAGjaNQOs3x4xiTB0/vnOvagDW44hvRC6VRUb5u3EJspMFajotfW	AU	1990-04-07	2024-07-05 09:15:00	active	Thomas	Wilson
1031	nina.ivanova@gmail.com	$2b$10$pOAGjaNQOs3x4xiTB0/vnOvagDW44hvRC6VRUb5u3EJspMFajotfW	RU	1994-12-21	2024-07-10 15:30:00	active	Nina	Ivanova
1032	hassan.mahmoud@gmail.com	$2b$10$pOAGjaNQOs3x4xiTB0/vnOvagDW44hvRC6VRUb5u3EJspMFajotfW	EG	1988-07-03	2024-07-15 11:45:00	active	Hassan	Mahmoud
1033	kate.o_connor@gmail.com	$2b$10$pOAGjaNQOs3x4xiTB0/vnOvagDW44hvRC6VRUb5u3EJspMFajotfW	IE	1992-09-11	2024-07-20 14:00:00	active	Kate	O'Connor
1034	lucas.fernandez@gmail.com	$2b$10$pOAGjaNQOs3x4xiTB0/vnOvagDW44hvRC6VRUb5u3EJspMFajotfW	AR	1995-02-26	2024-07-25 10:30:00	active	Lucas	Fernandez
1035	mia.hansen@gmail.com	$2b$10$pOAGjaNQOs3x4xiTB0/vnOvagDW44hvRC6VRUb5u3EJspMFajotfW	NO	1997-06-19	2024-08-01 12:45:00	active	Mia	Hansen
1036	alex.rodriguez@gmail.com	$2b$10$pOAGjaNQOs3x4xiTB0/vnOvagDW44hvRC6VRUb5u3EJspMFajotfW	MX	2009-04-15	2024-08-05 09:00:00	active	Alex	Rodriguez
1037	emily.jones@gmail.com	$2b$10$pOAGjaNQOs3x4xiTB0/vnOvagDW44hvRC6VRUb5u3EJspMFajotfW	US	2006-10-08	2024-08-10 16:20:00	active	Emily	Jones
1038	carlos.garcia@gmail.com	$2b$10$pOAGjaNQOs3x4xiTB0/vnOvagDW44hvRC6VRUb5u3EJspMFajotfW	ES	1989-03-14	2024-08-15 11:10:00	disabled	Carlos	Garcia
1039	yuki.sato@gmail.com	$2b$10$pOAGjaNQOs3x4xiTB0/vnOvagDW44hvRC6VRUb5u3EJspMFajotfW	JP	1993-11-29	2024-08-20 14:55:00	disabled	Yuki	Sato
1040	james.bond@gmail.com	$2b$10$pOAGjaNQOs3x4xiTB0/vnOvagDW44hvRC6VRUb5u3EJspMFajotfW	ES	2011-03-15	2024-01-10 10:00:00	active	James	Bond
\.


--
-- Data for Name: country; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.country (country_code, name, region) FROM stdin;
US	United States	North America
GB	United Kingdom	Europe
FR	France	Europe
DE	Germany	Europe
LB	Lebanon	Middle East
IT	Italy	Europe
ES	Spain	Europe
CA	Canada	North America
MX	Mexico	North America
BR	Brazil	South America
AR	Argentina	South America
JP	Japan	Asia
CN	China	Asia
IN	India	Asia
AU	Australia	Oceania
NZ	New Zealand	Oceania
ZA	South Africa	Africa
EG	Egypt	Africa
NG	Nigeria	Africa
RU	Russia	Europe/Asia
TR	Turkey	Europe/Asia
SA	Saudi Arabia	Asia
KR	South Korea	Asia
SE	Sweden	Europe
DK	Denmark	Europe
CZ	Czech Republic	Europe
PL	Poland	Europe
PT	Portugal	Europe
RO	Romania	Europe
NO	Norway	Europe
IE	Ireland	Europe
\.


--
-- Data for Name: department; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.department (department_id, name) FROM stdin;
70	HR
71	Content
72	Data & Analytics
73	Customer Service
74	Marketing
75	Finance
\.


--
-- Data for Name: device; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.device (device_id, user_id, device_type) FROM stdin;
40	1000	Desktop
41	1001	Mobile
42	1002	Tablet
43	1003	Smart TV
44	1004	Desktop
45	1005	Desktop
46	1006	Mobile
47	1007	Tablet
48	1008	Mobile
49	1009	Desktop
50	1010	Desktop
51	1011	Mobile
52	1012	Tablet
53	1013	Desktop
54	1014	Mobile
55	1000	Mobile
56	1001	Desktop
57	1005	Tablet
58	1006	Smart TV
59	1009	Mobile
60	1010	Tablet
61	1015	Desktop
62	1016	Mobile
63	1017	Tablet
64	1018	Smart TV
65	1019	Desktop
66	1020	Mobile
67	1021	Desktop
68	1022	Tablet
69	1023	Mobile
70	1024	Desktop
71	1025	Desktop
72	1026	Mobile
73	1027	Tablet
74	1028	Smart TV
75	1029	Desktop
76	1030	Mobile
77	1031	Desktop
78	1032	Tablet
79	1033	Mobile
80	1034	Desktop
81	1035	Mobile
82	1036	Tablet
83	1037	Desktop
84	1038	Mobile
85	1039	Desktop
86	1015	Mobile
87	1018	Desktop
88	1020	Tablet
89	1025	Mobile
90	1025	Smart TV
91	1026	Desktop
92	1027	Mobile
93	1030	Desktop
94	1030	Tablet
95	1032	Mobile
96	1034	Tablet
97	1036	Mobile
98	1037	Smart TV
99	1039	Mobile
100	1040	Web
101	1040	Mobile
\.


--
-- Data for Name: film; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.film (film_id, title, release_year, runtime_min, synopsis, age_rating, custom_poster_path, custom_backdrop_path, tmdb_id, date_added) FROM stdin;
300	Sebastiane	1976	86	The Roman emperor Diocletian exiles a soldier to a remote outpost where he faces persecution for his Christian faith in this Latin-language homoerotic masterpiece.	NC-17	\N	\N	\N	2025-08-17 00:00:00
301	Luna	1979	142	An opera singer struggles with her heroin-addicted son while dealing with her own troubled past in Rome.	R	\N	\N	\N	2025-08-27 00:00:00
302	Tangerine	2015	88	A transgender sex worker discovers her boyfriend and pimp has been cheating on her and sets out across LA to confront him.	R	\N	\N	\N	2025-09-06 00:00:00
304	Challengers	2024	131	A tennis prodigy turned coach finds herself caught in a love triangle between her husband and his former best friend and rival on the tennis court.	R	\N	\N	\N	2025-09-26 00:00:00
305	Rocco and His Brothers	1960	179	A family from southern Italy migrates to Milan where they struggle to adapt to urban life and internal family conflicts tear them apart.	PG-13	\N	\N	\N	2025-10-06 00:00:00
306	Beau Travail	1999	92	A former legionnaire recalls his time in the French Foreign Legion in Djibouti, where jealousy and obsession led to his downfall.	PG-13	\N	\N	\N	2025-10-16 00:00:00
307	The Idiots	1998	117	A group of friends form a commune and pretend to be mentally disabled in public to challenge social norms and bourgeois values.	NC-17	\N	\N	\N	2025-10-26 00:00:00
308	Dancer in the Dark	2000	140	A Czech immigrant factory worker in 1960s America is going blind and desperately saves money for her son's eye operation through her love of musicals.	R	\N	\N	\N	2025-11-05 00:00:00
309	Corpse Bride	2005	77	When a shy groom practices his wedding vows in the forest, he accidentally marries a deceased bride who takes him to the underworld.	PG	\N	\N	\N	2025-11-15 00:00:00
310	Flow	2024	84	A cat embarks on an epic journey after a flood devastates the world, navigating survival and companionship with other animals.	PG	\N	\N	\N	2025-11-20 00:00:00
311	Coraline	2009	100	An adventurous girl discovers a secret door in her new home that leads to an alternate reality where everything seems better, but darkness lurks beneath.	PG	\N	\N	\N	2025-11-25 00:00:00
312	Weapons	2024	95	Multiple storylines interweave following a group of high school students in a small town as a tragic event approaches.	R	\N	\N	\N	2025-11-30 00:00:00
313	Persona	1966	83	A nurse is put in charge of a mute actress and finds that their personas are melding together in mysterious and disturbing ways.	R	\N	\N	\N	2025-12-10 00:00:00
314	The Seventh Seal	1957	96	A medieval knight returning from the Crusades plays chess with Death in a quest for answers about life, death, and the existence of God.	PG-13	\N	\N	\N	2025-09-11 00:00:00
315	Wild Strawberries	1957	91	After living a life marked by coldness, an aging professor is forced to confront the emptiness of his existence during a long car journey.	PG	\N	\N	\N	2025-09-18 00:00:00
316	In the Mood for Love	2000	98	Two neighbors form a strong bond after both suspect extramarital activities of their spouses. However, they agree to keep their bond platonic so as not to be like their cheating spouses.	PG	\N	\N	\N	2025-12-11 00:00:00
317	Chungking Express	1994	102	Two melancholic Hong Kong policemen fall in love: one with a mysterious underworld figure, the other with a beautiful and ethereal waitress at a late-night restaurant.	PG-13	\N	\N	\N	2025-09-24 00:00:00
319	8½	1963	138	A harried movie director retreats into his memories and fantasies to cope with his impending nervous breakdown and creative crisis.	PG	\N	\N	\N	2025-09-14 00:00:00
320	La Dolce Vita	1960	174	A series of stories following a week in the life of a tabloid journalist in Rome as he searches for love and meaning in the modern world.	PG-13	\N	\N	\N	2025-09-21 00:00:00
321	Amarcord	1973	123	A semi-autobiographical coming-of-age story set in 1930s Rimini, following a year in the life of a small coastal town under fascism.	R	\N	\N	\N	2025-09-28 00:00:00
322	Stalker	1979	163	A guide leads two men through an area known as the Zone to find a room that grants wishes, exploring themes of faith, desire, and meaning.	PG	\N	\N	\N	2025-10-01 00:00:00
323	Solaris	1972	167	A psychologist is sent to a space station orbiting a distant planet to discover what has driven the crew to madness, only to confront his own past.	PG	\N	\N	\N	2025-10-08 00:00:00
324	The Mirror	1975	107	A dying man in his forties recalls his past. The film interweaves poetry, newsreel footage, and memories in a non-linear meditation on life and history.	PG-13	\N	\N	\N	2025-10-14 00:00:00
325	All About My Mother	1999	101	A single mother in Madrid sees her life shattered when her only son dies in a car accident, leading her on a journey to Barcelona to confront her past.	R	\N	\N	\N	2025-12-12 00:00:00
326	Talk to Her	2002	112	Two men form an unlikely friendship while caring for two women who are both in comas, exploring themes of communication, loneliness, and obsession.	R	\N	\N	\N	2025-10-18 00:00:00
327	Volver	2006	121	After her death, a mother returns to her home town in order to fix the situations she couldn't resolve during her life.	R	\N	\N	\N	2025-10-24 00:00:00
328	Cléo from 5 to 7	1962	90	A pop singer awaits test results for a potentially fatal illness in this real-time chronicle of two hours in her life in Paris.	PG	\N	\N	\N	2025-10-04 00:00:00
329	Vagabond	1985	105	A young woman's body is found frozen in a ditch. Through flashbacks and interviews, we learn about her final weeks as a drifter.	R	\N	\N	\N	2025-10-28 00:00:00
330	The Gleaners and I	2000	82	A documentary-essay on the art and practice of gleaning, from the harvest fields to the city streets, examining modern consumption and waste.	PG	\N	\N	\N	2025-10-31 00:00:00
332	Contempt	1963	103	A screenwriter is hired to rework a script for a film adaptation of Homer's Odyssey, but his marriage begins to disintegrate during the production.	PG-13	\N	\N	\N	2025-10-21 00:00:00
333	Pierrot le Fou	1965	110	A man escapes his boring middle-class life by running off with his former babysitter, embarking on a violent, poetic journey across France.	R	\N	\N	\N	2025-11-03 00:00:00
334	Three Colors: Blue	1993	98	A woman struggles to find a way to live her life after the death of her husband and child in a car accident, exploring themes of grief and liberation.	R	\N	\N	\N	2025-11-07 00:00:00
335	Three Colors: Red	1994	99	A model and a retired judge whose fates are mysteriously intertwined in this meditation on fate, chance, and human connection.	R	\N	\N	\N	2025-11-10 00:00:00
336	The Double Life of Véronique	1991	98	Two parallel stories about two identical women: one in Poland, one in France, who are mysteriously connected despite never meeting.	R	\N	\N	\N	2025-11-13 00:00:00
303	Anora	2024	139	A young sex worker from Brooklyn gets her fairy tale when she meets and marries the son of a Russian oligarch, but their relationship faces challenges.	R	\N	\N	1064213	2025-09-16 00:00:00
318	2046	2004	129	Several women in a futuristic Asian city are romantically involved with the same man, a science fiction writer living in a hotel room.	R	\N	\N	844	2025-10-11 00:00:00
337	The Gospel According to St. Matthew	1964	137	The life of Jesus Christ told in a stark, documentary-like style, emphasizing his revolutionary social message.	PG	\N	\N	\N	2025-11-17 00:00:00
338	Teorema	1968	98	A mysterious stranger visits a wealthy Italian family, seducing each member and forever changing their lives in this provocative allegory.	R	\N	\N	\N	2025-11-20 00:00:00
339	The Lobster	2015	119	In a dystopian near future, single people must find a mate within 45 days or be transformed into animals in this absurdist dark comedy.	R	\N	\N	\N	2025-12-15 00:00:00
340	Dogtooth	2009	97	A controlling father keeps his adult children prisoner in their family compound, creating a bizarre alternate reality for them.	R	\N	\N	\N	2025-11-27 00:00:00
341	The Killing of a Sacred Deer	2017	121	A surgeon forms a bond with a sinister teenage boy who begins threatening his family in this psychological horror-thriller.	R	\N	\N	\N	2025-11-30 00:00:00
342	Uncle Boonmee Who Can Recall His Past Lives	2010	114	Dying of kidney disease, a man spends his last days with his loved ones, including the ghost of his deceased wife and his lost son who has returned in a non-human form.	PG-13	\N	\N	\N	2025-12-03 00:00:00
343	Tropical Malady	2004	118	A romance between a soldier and a country boy splits into a mysterious folk tale about a shaman who transforms into a tiger.	R	\N	\N	\N	2025-12-07 00:00:00
344	Enter the Void	2009	161	An American drug dealer living in Tokyo is killed during a police raid and his spirit watches over his sister from the afterlife in this psychedelic odyssey.	NC-17	\N	\N	\N	2025-12-10 00:00:00
345	Climax	2018	97	French dancers gather in a remote, empty school building to rehearse, but after the group drinks sangria laced with LSD, the party descends into a nightmare.	NC-17	\N	\N	\N	2025-12-13 00:00:00
346	The Tree of Life	2011	139	The story of a family in 1950s Texas interweaves with cosmic imagery exploring the origins and meaning of life in this visual poem.	PG-13	\N	\N	\N	2025-12-14 00:00:00
347	Days of Heaven	1978	94	A hot-tempered farm laborer convinces the woman he loves to marry their wealthy, dying employer for his fortune in the Texas Panhandle.	PG	\N	\N	\N	2025-12-12 00:00:00
348	Le Havre	2011	93	When an African boy arrives by cargo ship in the port city of Le Havre, an aging shoe shiner takes pity on the child and welcomes him into his home.	PG-13	\N	\N	\N	2025-12-15 00:00:00
349	Fallen Leaves	2023	81	Two lonely souls in Helsinki stumble upon each other in this deadpan romantic comedy about finding connection in an indifferent world.	PG-13	\N	\N	\N	2025-12-15 00:00:00
350	Caché	2005	117	A French family is terrorized by anonymous videotapes that appear on their doorstep and suggest they are under surveillance.	R	\N	\N	\N	2025-12-09 00:00:00
351	The White Ribbon	2009	144	Strange events happen in a small German village on the eve of World War I, revealing the dark underpinnings of seemingly idyllic rural life.	R	\N	\N	\N	2025-12-06 00:00:00
352	Jeanne Dielman, 23 Commerce Quay, 1080 Brussels	1975	201	A lonely widowed housewife does her daily chores with mechanical precision, but a subtle change in her routine begins to reveal her inner life.	PG-13	\N	\N	\N	2025-12-04 00:00:00
353	Tokyo Story	1953	136	An elderly couple visit their children in Tokyo, only to find them too busy for their aging parents in this meditation on family and mortality.	PG	\N	\N	\N	2025-12-01 00:00:00
354	Late Spring	1949	108	A widowed father tries to persuade his daughter to marry, leading to a bittersweet exploration of filial duty and generational change.	PG	\N	\N	\N	2025-11-28 00:00:00
355	Portrait of a Lady on Fire	2019	122	On an isolated island in 18th century France, a female painter is commissioned to paint a wedding portrait of a reluctant bride-to-be.	R	\N	\N	\N	2025-12-15 00:00:00
356	Girlhood	2014	113	A French teenage girl from an underprivileged background navigates adolescence and forms bonds with a gang of girls in suburban Paris.	R	\N	\N	\N	2025-12-08 00:00:00
357	Oldboy	2003	120	After being kidnapped and imprisoned for fifteen years, a man is released and must find his captor within five days.	R	\N	\N	\N	2025-12-05 00:00:00
358	The Handmaiden	2016	145	A con-man hires a young woman as a handmaiden to help him trick a wealthy heiress, but the scheme becomes far more complex.	R	\N	\N	\N	2025-12-02 00:00:00
359	Yi Yi	2000	173	Each member of a middle-class Taipei family seeks to reconcile past and present relationships within their everyday modern life.	PG	\N	\N	\N	2025-11-29 00:00:00
360	A Brighter Summer Day	1991	237	Based on a true incident, a four-hour epic about youth violence and lost innocence in 1960s Taiwan.	PG-13	\N	\N	\N	2025-11-26 00:00:00
361	Synecdoche, New York	2008	124	A theater director struggles with his work and personal relationships as he creates a life-size replica of New York inside a warehouse.	R	\N	\N	\N	2025-11-24 00:00:00
362	I'm Thinking of Ending Things	2020	134	A young woman takes a road trip with her boyfriend to his family farm, but begins to question everything about their relationship and reality itself.	R	\N	\N	\N	2025-11-22 00:00:00
363	Evolution	2015	81	The only residents of a remote island are women and boys, where one young boy makes a discovery that will change his world.	R	\N	\N	\N	2025-11-19 00:00:00
364	You Were Never Really Here	2017	89	A traumatized veteran who rescues young girls from sex trafficking tries to save a politician's daughter from a dangerous conspiracy.	R	\N	\N	\N	2025-11-16 00:00:00
365	We Need to Talk About Kevin	2011	112	A mother struggles to come to terms with her teenage son's actions after he commits a horrific school massacre.	R	\N	\N	\N	2025-11-14 00:00:00
367	The Headless Woman	2008	87	After possibly hitting something with her car, a middle-class woman in Argentina becomes consumed by uncertainty and denial.	R	\N	\N	\N	2025-11-09 00:00:00
368	Zama	2017	115	An 18th-century Spanish officer stationed in Paraguay awaits a transfer while slowly losing his sanity in this colonial nightmare.	R	\N	\N	\N	2025-11-06 00:00:00
369	Shoplifters	2018	121	A family of small-time crooks take in a child they find on the street, forming unexpected bonds in this portrait of chosen family.	R	\N	\N	\N	2025-11-04 00:00:00
370	Still Walking	2008	115	A family gathers at the parents' home for a commemorative ritual, where long-held resentments and secrets slowly surface.	PG	\N	\N	\N	2025-11-01 00:00:00
371	4 Months, 3 Weeks and 2 Days	2007	113	Two university students in 1980s Romania help each other arrange an illegal abortion, navigating a harrowing day under Ceaușescu's regime.	R	\N	\N	\N	2025-10-29 00:00:00
372	Moonlight	2016	111	A young African-American man grapples with his identity and sexuality while growing up in a rough neighborhood of Miami.	R	\N	\N	\N	2025-10-26 00:00:00
373	Au Hasard Balthazar	1966	95	The story of a donkey and the various people who own him, showing the cruelty and suffering of existence.	PG	\N	\N	\N	2025-10-23 00:00:00
374	Pickpocket	1959	76	A young Parisian with a contempt for society turns to pickpocketing, leading to his gradual moral and spiritual awakening.	PG	\N	\N	\N	2025-10-20 00:00:00
375	Perfect Blue	1997	81	A retired pop singer turned actress' sense of reality starts to disintegrate as she is stalked by an obsessed fan.	R	\N	\N	\N	2025-10-17 00:00:00
376	Paprika	2006	90	A device that allows therapists to enter patients' dreams is stolen, threatening to destroy the minds of those who use it.	R	\N	\N	\N	2025-10-14 00:00:00
377	I Am Love	2010	120	Emma left Russia to live with her husband in Italy. Now a member of a powerful industrial family, she is the respected mother of three, but feels unfulfilled. One day, Antonio, a talented chef and her son's friend, makes her senses kindle.	PG	\N	\N	\N	2025-12-15 09:30:33.204338
378	A Summer's Tale	1996	114	Awaiting his girlfriend Léna’s arrival at the Breton seaside resort of Dinard, Gaspard befriends—and flirts heavily with—two other women, the companionable ethnology student Margot and the sensual townie Solène, making for a rather complicated situation when Léna finally arrives.	PG	\N	\N	\N	2025-12-15 09:35:12.341825
366	Attenberg	2010	97	A young woman in a dying Greek industrial town grapples with her sexuality, impending loss, and connection to humanity through animal documentaries.	R	/x2mvwsKsPdBiQXyQzCrmelwloP4.jpg	/nvg8oPS5JfU2GDMubSc7OuAcglT.jpg	62321	2025-11-12 00:00:00
331	Breathless	1960	90	A young car thief kills a policeman and tries to persuade a girl to hide with him in Italy in this revolutionary French New Wave film.	PG-13	\N	\N	\N	2025-12-13 00:00:00
\.


--
-- Data for Name: film_genre; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.film_genre (film_id, genre_id) FROM stdin;
300	100
300	106
301	100
302	100
302	101
303	100
303	101
303	104
304	100
304	104
305	100
306	100
307	100
307	101
308	100
308	108
309	107
309	109
309	104
310	107
310	109
311	107
311	109
312	100
312	102
313	100
313	102
314	100
314	109
315	100
316	100
316	104
317	100
317	104
317	101
318	100
318	104
318	110
319	100
320	100
320	101
321	100
321	101
322	100
322	110
323	100
323	110
323	112
324	100
325	100
326	100
326	104
327	100
327	101
328	100
329	100
330	103
332	100
332	104
333	100
333	104
334	100
335	100
335	104
335	112
336	100
336	109
336	104
337	100
337	106
338	100
339	100
339	101
339	104
340	100
340	102
341	100
341	102
341	111
342	100
342	109
343	100
343	104
343	109
344	100
344	109
345	100
345	111
345	102
346	100
347	100
347	104
348	100
348	101
349	100
349	104
349	101
350	100
350	102
350	112
351	100
351	102
351	112
352	100
353	100
354	100
355	100
355	104
356	100
357	100
357	102
357	105
358	100
358	104
358	102
359	100
360	100
360	104
361	100
362	100
362	102
363	100
363	111
363	110
364	100
364	102
365	100
365	102
366	100
367	100
367	102
367	112
368	100
368	106
369	100
370	100
371	100
372	100
374	100
375	107
375	102
375	111
376	107
376	110
376	109
377	100
377	104
378	101
378	100
378	104
373	100
331	100
331	104
\.


--
-- Data for Name: film_restriction; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.film_restriction (restriction_id, film_id, restriction_type, min_age, country_code, start_date, end_date, reason_note) FROM stdin;
10	305	AGE	13	\N	\N	\N	Age Too Low
11	306	AGE	13	\N	\N	\N	Age Too Low
12	314	AGE	13	\N	\N	\N	Age Too Low
13	317	AGE	13	\N	\N	\N	Age Too Low
14	320	AGE	13	\N	\N	\N	Age Too Low
15	324	AGE	13	\N	\N	\N	Age Too Low
17	332	AGE	13	\N	\N	\N	Age Too Low
18	342	AGE	13	\N	\N	\N	Age Too Low
19	346	AGE	13	\N	\N	\N	Age Too Low
20	348	AGE	13	\N	\N	\N	Age Too Low
21	349	AGE	13	\N	\N	\N	Age Too Low
22	352	AGE	13	\N	\N	\N	Age Too Low
23	360	AGE	13	\N	\N	\N	Age Too Low
24	301	AGE	17	\N	\N	\N	Age Too Low
25	302	AGE	17	\N	\N	\N	Age Too Low
26	303	AGE	17	\N	\N	\N	Age Too Low
27	304	AGE	17	\N	\N	\N	Age Too Low
28	308	AGE	17	\N	\N	\N	Age Too Low
29	312	AGE	17	\N	\N	\N	Age Too Low
30	313	AGE	17	\N	\N	\N	Age Too Low
31	318	AGE	17	\N	\N	\N	Age Too Low
32	321	AGE	17	\N	\N	\N	Age Too Low
33	325	AGE	17	\N	\N	\N	Age Too Low
34	326	AGE	17	\N	\N	\N	Age Too Low
35	327	AGE	17	\N	\N	\N	Age Too Low
36	329	AGE	17	\N	\N	\N	Age Too Low
37	333	AGE	17	\N	\N	\N	Age Too Low
38	334	AGE	17	\N	\N	\N	Age Too Low
39	335	AGE	17	\N	\N	\N	Age Too Low
40	336	AGE	17	\N	\N	\N	Age Too Low
41	338	AGE	17	\N	\N	\N	Age Too Low
42	339	AGE	17	\N	\N	\N	Age Too Low
43	340	AGE	17	\N	\N	\N	Age Too Low
44	341	AGE	17	\N	\N	\N	Age Too Low
45	343	AGE	17	\N	\N	\N	Age Too Low
46	350	AGE	17	\N	\N	\N	Age Too Low
47	351	AGE	17	\N	\N	\N	Age Too Low
48	355	AGE	17	\N	\N	\N	Age Too Low
49	356	AGE	17	\N	\N	\N	Age Too Low
50	357	AGE	17	\N	\N	\N	Age Too Low
51	358	AGE	17	\N	\N	\N	Age Too Low
52	361	AGE	17	\N	\N	\N	Age Too Low
53	362	AGE	17	\N	\N	\N	Age Too Low
54	363	AGE	17	\N	\N	\N	Age Too Low
55	364	AGE	17	\N	\N	\N	Age Too Low
56	365	AGE	17	\N	\N	\N	Age Too Low
57	366	AGE	17	\N	\N	\N	Age Too Low
58	367	AGE	17	\N	\N	\N	Age Too Low
59	368	AGE	17	\N	\N	\N	Age Too Low
60	369	AGE	17	\N	\N	\N	Age Too Low
61	371	AGE	17	\N	\N	\N	Age Too Low
62	372	AGE	17	\N	\N	\N	Age Too Low
63	375	AGE	17	\N	\N	\N	Age Too Low
64	376	AGE	17	\N	\N	\N	Age Too Low
65	300	AGE	18	\N	\N	\N	Age Too Low
66	307	AGE	18	\N	\N	\N	Age Too Low
67	344	AGE	18	\N	\N	\N	Age Too Low
68	345	AGE	18	\N	\N	\N	Age Too Low
69	300	COUNTRY	\N	SA	\N	\N	Blocked in Country
70	300	COUNTRY	\N	TR	\N	\N	Blocked in Country
71	300	COUNTRY	\N	IN	\N	\N	Blocked in Country
72	300	COUNTRY	\N	RU	\N	\N	Blocked in Country
73	307	COUNTRY	\N	SA	\N	\N	Blocked in Country
74	307	COUNTRY	\N	TR	\N	\N	Blocked in Country
75	307	COUNTRY	\N	IN	\N	\N	Blocked in Country
76	338	COUNTRY	\N	SA	\N	\N	Blocked in Country
77	338	COUNTRY	\N	IN	\N	\N	Blocked in Country
78	344	COUNTRY	\N	SA	\N	\N	Blocked in Country
79	344	COUNTRY	\N	TR	\N	\N	Blocked in Country
80	344	COUNTRY	\N	IN	\N	\N	Blocked in Country
81	344	COUNTRY	\N	RU	\N	\N	Blocked in Country
82	345	COUNTRY	\N	SA	\N	\N	Blocked in Country
83	345	COUNTRY	\N	TR	\N	\N	Blocked in Country
84	345	COUNTRY	\N	IN	\N	\N	Blocked in Country
85	345	COUNTRY	\N	RU	\N	\N	Blocked in Country
86	355	COUNTRY	\N	SA	\N	\N	Blocked in Country
87	355	COUNTRY	\N	RU	\N	\N	Blocked in Country
88	357	COUNTRY	\N	SA	\N	\N	Blocked in Country
89	358	COUNTRY	\N	SA	\N	\N	Blocked in Country
90	358	COUNTRY	\N	TR	\N	\N	Blocked in Country
91	372	COUNTRY	\N	SA	\N	\N	Blocked in Country
92	372	COUNTRY	\N	RU	\N	\N	Blocked in Country
94	377	AGE	10	\N	\N	\N	Age Too Low
95	378	AGE	10	\N	\N	\N	Age Too Low
96	373	AGE	10	\N	\N	\N	Age Too Low
97	373	COUNTRY	\N	ES	\N	\N	Blocked in Country
98	331	AGE	13	\N	\N	\N	Age Too Low
99	331	COUNTRY	\N	ES	\N	\N	Blocked in Country
\.


--
-- Data for Name: genre; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.genre (genre_id, name) FROM stdin;
100	Drama
101	Comedy
102	Thriller
103	Documentary
104	Romance
105	Action
106	History
107	Animation
108	Musical
109	Fantasy
110	Science Fiction
111	Horror
112	Mystery
\.


--
-- Data for Name: review; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.review (review_id, user_id, film_id, rating, review_text, created_at) FROM stdin;
60	1003	305	4	A slow burn, but worth the patience.	2025-08-01 17:36:00
61	1028	309	4	A slow burn, but worth the patience.	2025-08-01 21:15:00
62	1031	305	4	\N	2025-08-02 13:50:00
63	1022	354	4	\N	2025-08-02 18:15:00
64	1034	367	5	\N	2025-08-03 00:11:00
65	1005	350	4	Captivating and intense.	2025-08-04 18:28:00
66	1020	312	4	Brilliant direction and performances.	2025-08-04 22:35:00
67	1011	357	4	Deeply moving and profound.	2025-08-05 01:11:00
68	1014	309	5	\N	2025-08-05 18:40:00
69	1028	306	4	\N	2025-08-06 14:06:00
70	1002	376	2	One of the best films I've seen this year.	2025-08-06 15:21:00
71	1018	303	4	\N	2025-08-06 15:48:00
72	1030	344	3	\N	2025-08-07 12:38:00
73	1037	308	3	\N	2025-08-07 12:43:00
74	1004	312	3	A masterpiece of arthouse cinema.	2025-08-07 17:45:00
75	1000	372	1	\N	2025-08-07 21:46:00
76	1026	305	5	\N	2025-08-08 02:03:00
77	1022	304	4	Absolutely stunning cinematography!	2025-08-08 15:31:00
78	1026	362	5	\N	2025-08-08 19:38:00
79	1018	330	5	\N	2025-08-09 14:05:00
80	1022	372	3	A slow burn, but worth the patience.	2025-08-10 12:32:00
81	1030	339	3	A bold artistic statement.	2025-08-10 14:30:00
82	1019	340	3	\N	2025-08-11 11:30:00
83	1035	326	4	\N	2025-08-13 22:10:00
84	1010	360	5	\N	2025-08-14 00:19:00
85	1007	326	5	Haunting and unforgettable.	2025-08-14 17:35:00
86	1005	316	4	\N	2025-08-14 19:34:00
87	1020	311	4	\N	2025-08-15 12:28:00
88	1034	301	4	Incredible attention to detail.	2025-08-15 14:08:00
89	1021	311	3	A unique vision brilliantly executed.	2025-08-15 14:40:00
90	1011	318	5	An emotional rollercoaster.	2025-08-15 15:42:00
91	1023	303	3	A slow burn, but worth the patience.	2025-08-15 21:17:00
92	1009	312	2	\N	2025-08-16 13:52:00
93	1025	376	4	\N	2025-08-16 15:22:00
94	1027	327	3	Beautifully crafted story.	2025-08-16 22:59:00
95	1001	349	4	\N	2025-08-17 13:39:00
96	1010	353	3	An emotional rollercoaster.	2025-08-17 16:21:00
97	1000	341	3	\N	2025-08-17 18:27:00
98	1034	363	3	Captivating and intense.	2025-08-17 20:24:00
99	1007	353	5	A slow burn, but worth the patience.	2025-08-18 19:20:00
100	1035	375	3	\N	2025-08-19 11:43:00
101	1027	325	4	An emotional rollercoaster.	2025-08-19 18:00:00
102	1018	324	5	\N	2025-08-19 18:33:00
103	1034	307	5	\N	2025-08-19 23:39:00
104	1033	366	2	Thought-provoking and beautifully shot.	2025-08-20 13:25:00
105	1003	336	1	Haunting and unforgettable.	2025-08-20 14:14:00
106	1026	342	4	Incredible attention to detail.	2025-08-20 18:59:00
107	1032	309	4	Pure cinematic poetry.	2025-08-20 19:34:00
108	1009	311	3	Absolutely stunning cinematography!	2025-08-20 22:25:00
109	1029	336	3	Deeply moving and profound.	2025-08-21 13:47:00
110	1010	326	5	Incredible attention to detail.	2025-08-21 14:40:00
111	1014	364	4	The cinematography alone is worth it.	2025-08-21 18:56:00
112	1009	300	3	\N	2025-08-21 19:56:00
113	1002	318	5	Visually stunning, emotionally powerful.	2025-08-21 22:54:00
114	1031	351	3	Absolutely stunning cinematography!	2025-08-22 00:25:00
115	1035	314	1	\N	2025-08-22 00:27:00
116	1009	375	4	\N	2025-08-22 13:31:00
117	1011	362	4	Challenging but rewarding viewing experience.	2025-08-22 14:27:00
118	1011	360	5	\N	2025-08-23 18:13:00
119	1016	301	3	Brilliant direction and performances.	2025-08-23 19:10:00
120	1004	300	2	Brilliant direction and performances.	2025-08-23 20:09:00
121	1028	304	4	\N	2025-08-23 20:12:00
122	1037	304	3	\N	2025-08-24 10:21:00
123	1027	359	3	Haunting and unforgettable.	2025-08-24 17:17:00
124	1001	325	5	One of the best films I've seen this year.	2025-08-25 19:06:00
125	1035	308	4	Absolutely stunning cinematography!	2025-08-25 22:17:00
126	1026	303	4	\N	2025-08-26 13:44:00
127	1003	347	3	A masterpiece of arthouse cinema.	2025-08-26 15:14:00
128	1028	329	4	Thought-provoking and beautifully shot.	2025-08-26 18:45:00
129	1016	311	4	One of the best films I've seen this year.	2025-08-27 17:46:00
130	1031	359	3	\N	2025-08-27 20:51:00
131	1009	335	4	Captivating and intense.	2025-08-28 00:29:00
132	1028	347	4	Incredible attention to detail.	2025-08-28 10:58:00
133	1028	301	5	Captivating and intense.	2025-08-28 13:12:00
134	1029	342	3	\N	2025-08-30 01:05:00
135	1027	365	3	Not what I expected, but still enjoyable.	2025-08-30 16:28:00
136	1014	363	5	Beautifully crafted story.	2025-08-30 17:37:00
137	1022	301	2	Absolutely stunning cinematography!	2025-08-30 18:54:00
138	1019	338	4	Visually stunning, emotionally powerful.	2025-08-30 23:38:00
139	1020	317	3	Captivating and intense.	2025-08-31 13:41:00
140	1037	322	4	Visually stunning, emotionally powerful.	2025-08-31 14:05:00
141	1017	301	4	\N	2025-08-31 21:59:00
142	1011	361	5	Challenging but rewarding viewing experience.	2025-09-01 12:04:00
143	1024	365	5	Visually stunning, emotionally powerful.	2025-09-02 17:32:00
144	1000	308	4	A masterpiece of arthouse cinema.	2025-09-02 17:59:00
145	1004	311	4	Pure cinematic poetry.	2025-09-02 19:08:00
146	1027	338	4	\N	2025-09-03 01:53:00
147	1000	318	4	\N	2025-09-03 14:37:00
148	1009	366	5	\N	2025-09-03 17:29:00
149	1002	305	4	\N	2025-09-04 14:00:00
150	1022	363	5	\N	2025-09-05 13:55:00
151	1023	351	3	Beautifully crafted story.	2025-09-05 17:45:00
152	1023	348	4	Visually stunning, emotionally powerful.	2025-09-05 21:25:00
153	1006	332	5	\N	2025-09-06 17:20:00
154	1004	306	4	Pure cinematic poetry.	2025-09-06 23:18:00
155	1010	312	5	\N	2025-09-07 11:12:00
156	1033	367	4	Mesmerizing from start to finish.	2025-09-07 12:10:00
157	1023	302	4	Deeply moving and profound.	2025-09-07 13:59:00
158	1037	301	1	Brilliant direction and performances.	2025-09-07 14:09:00
159	1034	353	4	\N	2025-09-07 17:42:00
160	1010	333	4	\N	2025-09-07 19:22:00
161	1020	371	4	Deeply moving and profound.	2025-09-07 22:16:00
162	1023	301	5	\N	2025-09-08 01:48:00
163	1015	361	5	Brilliant direction and performances.	2025-09-08 21:46:00
164	1026	315	3	Incredible attention to detail.	2025-09-08 22:16:00
165	1011	308	4	Beautifully crafted story.	2025-09-09 01:46:00
166	1035	337	4	\N	2025-09-09 11:48:00
167	1011	353	4	\N	2025-09-09 12:16:00
168	1031	313	4	Beautifully crafted story.	2025-09-09 17:22:00
169	1025	300	3	\N	2025-09-10 12:37:00
170	1025	306	4	Brilliant direction and performances.	2025-09-10 16:39:00
171	1022	355	3	The cinematography alone is worth it.	2025-09-10 17:10:00
172	1034	331	4	\N	2025-09-11 00:53:00
173	1029	346	5	A unique vision brilliantly executed.	2025-09-11 10:30:00
174	1007	300	4	\N	2025-09-11 11:59:00
175	1018	362	3	\N	2025-09-11 13:57:00
176	1023	333	3	\N	2025-09-11 13:59:00
177	1001	363	4	\N	2025-09-11 18:12:00
178	1022	313	4	\N	2025-09-11 19:06:00
179	1014	322	3	Not what I expected, but still enjoyable.	2025-09-12 16:15:00
180	1026	331	5	\N	2025-09-12 21:11:00
181	1036	361	4	\N	2025-09-12 23:22:00
182	1021	323	5	\N	2025-09-13 20:11:00
183	1010	313	3	Beautifully crafted story.	2025-09-14 00:02:00
184	1007	373	3	An emotional rollercoaster.	2025-09-14 22:23:00
185	1005	371	3	\N	2025-09-15 00:26:00
186	1000	348	4	\N	2025-09-15 10:56:00
187	1020	310	3	A unique vision brilliantly executed.	2025-09-15 17:14:00
188	1024	320	3	Pure cinematic poetry.	2025-09-15 22:16:00
189	1033	351	4	\N	2025-09-15 22:18:00
190	1024	301	5	Mesmerizing from start to finish.	2025-09-16 00:19:00
191	1019	348	3	\N	2025-09-16 14:14:00
192	1004	366	4	\N	2025-09-17 12:35:00
193	1007	323	4	\N	2025-09-17 12:52:00
194	1011	305	5	\N	2025-09-17 13:48:00
195	1021	335	3	Captivating and intense.	2025-09-18 13:31:00
196	1000	368	4	\N	2025-09-18 16:18:00
197	1037	352	3	Pure cinematic poetry.	2025-09-18 18:33:00
198	1001	300	4	\N	2025-09-19 15:20:00
199	1029	312	2	\N	2025-09-19 17:05:00
200	1026	324	5	Mesmerizing from start to finish.	2025-09-19 19:42:00
201	1014	357	4	\N	2025-09-19 21:26:00
202	1026	329	4	Incredible attention to detail.	2025-09-19 23:23:00
203	1010	334	5	\N	2025-09-20 10:32:00
204	1024	339	2	Beautifully crafted story.	2025-09-20 14:08:00
205	1021	362	3	Not what I expected, but still enjoyable.	2025-09-20 19:27:00
206	1025	309	2	Challenging but rewarding viewing experience.	2025-09-20 23:41:00
207	1020	330	4	Not what I expected, but still enjoyable.	2025-09-21 10:28:00
208	1002	373	4	\N	2025-09-21 23:28:00
209	1033	327	5	Visually stunning, emotionally powerful.	2025-09-22 13:08:00
210	1018	301	4	Mesmerizing from start to finish.	2025-09-22 14:38:00
211	1018	300	3	\N	2025-09-22 15:03:00
212	1027	330	3	A unique vision brilliantly executed.	2025-09-22 15:36:00
213	1010	374	3	\N	2025-09-22 16:41:00
214	1017	339	4	Absolutely stunning cinematography!	2025-09-23 12:23:00
215	1031	370	4	Absolutely stunning cinematography!	2025-09-23 14:28:00
216	1021	308	4	A masterpiece of arthouse cinema.	2025-09-23 17:04:00
217	1031	346	3	\N	2025-09-23 22:07:00
218	1033	322	4	\N	2025-09-23 23:55:00
219	1035	341	4	A masterpiece of arthouse cinema.	2025-09-25 19:29:00
220	1023	349	3	Haunting and unforgettable.	2025-09-26 18:49:00
221	1021	314	4	Mesmerizing from start to finish.	2025-09-26 19:56:00
222	1003	340	4	Pure cinematic poetry.	2025-09-26 22:32:00
223	1026	336	3	Pure cinematic poetry.	2025-09-27 20:46:00
224	1010	340	4	Absolutely stunning cinematography!	2025-09-27 21:31:00
225	1021	306	1	One of the best films I've seen this year.	2025-09-27 23:14:00
226	1007	301	3	\N	2025-09-28 01:13:00
227	1028	346	4	Haunting and unforgettable.	2025-09-28 15:50:00
228	1016	312	3	A slow burn, but worth the patience.	2025-09-28 17:50:00
229	1031	328	3	Thought-provoking and beautifully shot.	2025-09-28 22:03:00
230	1009	324	4	Brilliant direction and performances.	2025-09-29 00:02:00
231	1034	339	4	\N	2025-09-29 13:09:00
232	1023	300	3	\N	2025-09-29 18:43:00
233	1019	317	3	Not what I expected, but still enjoyable.	2025-09-30 00:21:00
234	1016	333	4	\N	2025-09-30 00:42:00
235	1014	356	3	\N	2025-09-30 13:46:00
236	1022	373	5	\N	2025-09-30 15:13:00
237	1034	316	4	Absolutely stunning cinematography!	2025-10-01 19:21:00
238	1009	304	4	Beautifully crafted story.	2025-10-01 23:12:00
239	1015	321	4	Captivating and intense.	2025-10-02 10:25:00
240	1033	359	4	\N	2025-10-02 18:05:00
241	1033	358	3	Captivating and intense.	2025-10-03 00:14:00
242	1019	306	5	Challenging but rewarding viewing experience.	2025-10-03 11:41:00
243	1006	323	5	Challenging but rewarding viewing experience.	2025-10-03 14:25:00
244	1003	312	4	A slow burn, but worth the patience.	2025-10-03 18:43:00
245	1007	313	5	A bold artistic statement.	2025-10-04 00:54:00
246	1034	354	4	A slow burn, but worth the patience.	2025-10-04 01:35:00
247	1026	309	4	Captivating and intense.	2025-10-04 18:07:00
248	1017	303	4	Captivating and intense.	2025-10-04 21:31:00
249	1018	347	4	\N	2025-10-04 22:06:00
250	1029	352	4	Absolutely stunning cinematography!	2025-10-05 00:56:00
251	1025	340	4	Brilliant direction and performances.	2025-10-05 16:13:00
252	1034	332	2	Thought-provoking and beautifully shot.	2025-10-05 22:27:00
253	1032	372	4	A slow burn, but worth the patience.	2025-10-05 23:49:00
254	1037	345	5	\N	2025-10-06 11:55:00
255	1006	343	4	Visually stunning, emotionally powerful.	2025-10-06 17:15:00
256	1016	365	4	Brilliant direction and performances.	2025-10-06 20:58:00
257	1003	373	5	Absolutely stunning cinematography!	2025-10-08 11:34:00
258	1029	354	3	A bold artistic statement.	2025-10-08 14:14:00
259	1035	358	1	One of the best films I've seen this year.	2025-10-08 19:16:00
260	1035	319	4	A bold artistic statement.	2025-10-08 19:38:00
261	1034	340	3	An emotional rollercoaster.	2025-10-09 15:06:00
262	1004	356	3	\N	2025-10-09 17:33:00
263	1009	318	4	Absolutely stunning cinematography!	2025-10-10 01:03:00
264	1035	360	5	Incredible attention to detail.	2025-10-10 11:31:00
265	1024	303	4	\N	2025-10-10 13:51:00
266	1010	308	4	A bold artistic statement.	2025-10-10 20:36:00
267	1005	359	5	\N	2025-10-11 20:52:00
268	1017	334	5	A slow burn, but worth the patience.	2025-10-12 23:02:00
269	1006	306	4	\N	2025-10-12 23:08:00
270	1024	325	3	Thought-provoking and beautifully shot.	2025-10-13 01:03:00
271	1022	331	4	Beautifully crafted story.	2025-10-13 15:29:00
272	1032	305	3	Captivating and intense.	2025-10-13 16:37:00
273	1006	357	4	The cinematography alone is worth it.	2025-10-13 20:52:00
274	1035	364	5	Haunting and unforgettable.	2025-10-14 13:13:00
275	1027	343	4	Not what I expected, but still enjoyable.	2025-10-15 01:15:00
276	1036	337	4	A unique vision brilliantly executed.	2025-10-15 13:23:00
277	1024	356	5	\N	2025-10-15 18:07:00
278	1035	343	4	The cinematography alone is worth it.	2025-10-15 22:06:00
279	1036	307	4	Incredible attention to detail.	2025-10-15 23:17:00
280	1034	309	4	Mesmerizing from start to finish.	2025-10-16 12:30:00
281	1031	308	3	\N	2025-10-16 21:33:00
282	1036	357	5	\N	2025-10-17 16:37:00
283	1003	310	1	A masterpiece of arthouse cinema.	2025-10-17 17:35:00
284	1021	304	5	Challenging but rewarding viewing experience.	2025-10-17 22:10:00
285	1030	313	4	\N	2025-10-18 11:02:00
286	1000	363	4	Haunting and unforgettable.	2025-10-18 20:31:00
287	1037	315	1	\N	2025-10-20 23:22:00
288	1025	313	3	A slow burn, but worth the patience.	2025-10-20 23:42:00
289	1035	310	4	\N	2025-10-21 10:14:00
290	1036	310	3	Mesmerizing from start to finish.	2025-10-21 16:59:00
291	1002	334	1	\N	2025-10-21 18:16:00
292	1035	345	3	A slow burn, but worth the patience.	2025-10-22 02:44:00
293	1035	305	2	\N	2025-10-22 11:48:00
294	1028	305	4	\N	2025-10-22 12:09:00
295	1026	312	3	\N	2025-10-22 13:53:00
296	1019	300	4	Brilliant direction and performances.	2025-10-23 16:47:00
297	1007	344	4	\N	2025-10-23 19:09:00
298	1033	303	3	\N	2025-10-24 02:08:00
299	1019	368	4	Brilliant direction and performances.	2025-10-24 12:05:00
300	1026	360	5	Visually stunning, emotionally powerful.	2025-10-24 13:32:00
301	1016	320	4	Captivating and intense.	2025-10-24 16:50:00
302	1023	367	3	Visually stunning, emotionally powerful.	2025-10-25 19:59:00
303	1029	374	5	The cinematography alone is worth it.	2025-10-25 20:00:00
304	1011	309	3	A slow burn, but worth the patience.	2025-10-25 21:11:00
305	1001	310	4	A slow burn, but worth the patience.	2025-10-26 14:34:00
306	1034	369	4	An emotional rollercoaster.	2025-10-27 12:59:00
307	1024	344	3	Absolutely stunning cinematography!	2025-10-27 15:35:00
308	1032	362	4	\N	2025-10-28 15:44:00
309	1028	369	3	\N	2025-10-28 15:48:00
310	1004	308	3	A unique vision brilliantly executed.	2025-10-28 20:35:00
311	1014	302	3	Haunting and unforgettable.	2025-10-28 23:10:00
312	1003	372	3	Deeply moving and profound.	2025-10-29 00:33:00
313	1025	319	5	\N	2025-10-29 12:40:00
314	1016	310	4	\N	2025-10-29 18:11:00
315	1006	322	5	\N	2025-10-29 21:00:00
316	1035	350	3	\N	2025-10-29 23:59:00
317	1033	355	5	The cinematography alone is worth it.	2025-10-30 12:53:00
318	1005	303	5	\N	2025-10-30 13:53:00
319	1017	319	4	\N	2025-10-30 14:30:00
320	1019	302	3	Absolutely stunning cinematography!	2025-10-31 11:05:00
321	1016	351	1	\N	2025-10-31 11:17:00
322	1035	338	4	\N	2025-10-31 18:26:00
323	1004	358	3	Thought-provoking and beautifully shot.	2025-10-31 19:05:00
324	1005	309	4	A bold artistic statement.	2025-10-31 21:35:00
325	1024	321	4	Visually stunning, emotionally powerful.	2025-11-01 11:35:00
326	1001	324	4	\N	2025-11-01 14:01:00
327	1031	314	4	\N	2025-11-01 16:32:00
328	1024	310	4	\N	2025-11-01 18:01:00
329	1011	306	5	\N	2025-11-01 18:45:00
330	1002	337	1	An emotional rollercoaster.	2025-11-02 11:07:00
331	1000	303	3	The cinematography alone is worth it.	2025-11-02 12:51:00
332	1001	306	3	\N	2025-11-02 18:58:00
333	1004	345	4	Haunting and unforgettable.	2025-11-03 15:17:00
334	1024	334	2	\N	2025-11-03 20:12:00
335	1036	320	3	A bold artistic statement.	2025-11-03 21:26:00
336	1016	308	5	A unique vision brilliantly executed.	2025-11-04 12:37:00
337	1004	307	3	\N	2025-11-04 21:47:00
338	1035	349	3	Visually stunning, emotionally powerful.	2025-11-04 21:57:00
339	1014	367	5	Pure cinematic poetry.	2025-11-04 22:48:00
340	1002	370	3	Pure cinematic poetry.	2025-11-05 20:03:00
341	1010	342	5	A masterpiece of arthouse cinema.	2025-11-06 15:02:00
342	1034	343	4	An emotional rollercoaster.	2025-11-06 15:17:00
343	1015	326	5	Incredible attention to detail.	2025-11-06 15:42:00
344	1024	343	4	Haunting and unforgettable.	2025-11-07 00:26:00
345	1018	304	2	\N	2025-11-07 12:48:00
346	1022	310	3	\N	2025-11-08 00:15:00
347	1003	301	5	\N	2025-11-08 14:14:00
348	1018	369	3	A masterpiece of arthouse cinema.	2025-11-08 15:10:00
349	1019	311	3	\N	2025-11-08 17:21:00
350	1017	364	1	Beautifully crafted story.	2025-11-08 21:01:00
351	1005	326	3	\N	2025-11-08 23:57:00
352	1006	302	5	Pure cinematic poetry.	2025-11-09 20:50:00
353	1029	339	5	\N	2025-11-10 18:53:00
354	1017	358	1	Mesmerizing from start to finish.	2025-11-10 19:50:00
355	1032	359	4	A masterpiece of arthouse cinema.	2025-11-11 18:13:00
356	1002	301	1	\N	2025-11-11 23:00:00
357	1028	317	5	Mesmerizing from start to finish.	2025-11-12 15:59:00
358	1003	304	4	\N	2025-11-12 18:43:00
359	1022	339	4	Beautifully crafted story.	2025-11-12 21:39:00
360	1011	328	3	Pure cinematic poetry.	2025-11-13 19:20:00
361	1023	339	3	\N	2025-11-13 20:07:00
362	1027	316	5	Captivating and intense.	2025-11-13 23:19:00
363	1002	365	4	Not what I expected, but still enjoyable.	2025-11-14 11:53:00
364	1037	328	3	\N	2025-11-14 16:23:00
365	1002	309	2	Haunting and unforgettable.	2025-11-14 23:04:00
366	1005	301	4	Visually stunning, emotionally powerful.	2025-11-15 13:55:00
367	1014	303	4	Visually stunning, emotionally powerful.	2025-11-16 00:00:00
368	1034	361	4	Haunting and unforgettable.	2025-11-16 11:45:00
369	1015	345	3	A unique vision brilliantly executed.	2025-11-16 15:37:00
370	1026	327	4	\N	2025-11-16 22:54:00
371	1033	300	3	Brilliant direction and performances.	2025-11-17 00:50:00
372	1030	303	4	\N	2025-11-17 17:47:00
373	1036	336	1	\N	2025-11-17 21:32:00
374	1022	376	4	Brilliant direction and performances.	2025-11-17 23:17:00
375	1034	366	4	\N	2025-11-18 02:42:00
376	1026	375	3	One of the best films I've seen this year.	2025-11-18 11:30:00
377	1030	331	4	A masterpiece of arthouse cinema.	2025-11-18 19:11:00
378	1001	340	3	A unique vision brilliantly executed.	2025-11-18 21:31:00
379	1014	305	1	A unique vision brilliantly executed.	2025-11-19 00:00:00
380	1019	352	4	A unique vision brilliantly executed.	2025-11-19 13:43:00
381	1021	301	4	Beautifully crafted story.	2025-11-19 20:09:00
382	1032	355	5	Challenging but rewarding viewing experience.	2025-11-20 12:15:00
383	1002	340	4	Haunting and unforgettable.	2025-11-20 18:26:00
384	1026	306	4	An emotional rollercoaster.	2025-11-20 19:28:00
385	1031	374	4	Brilliant direction and performances.	2025-11-21 13:19:00
386	1021	300	4	\N	2025-11-21 17:55:00
387	1001	371	4	One of the best films I've seen this year.	2025-11-21 22:50:00
388	1004	352	4	\N	2025-11-22 15:20:00
389	1002	328	3	\N	2025-11-22 16:48:00
390	1000	311	4	A masterpiece of arthouse cinema.	2025-11-23 14:50:00
391	1006	308	3	\N	2025-11-23 22:58:00
392	1005	310	4	\N	2025-11-24 18:23:00
393	1014	319	4	Haunting and unforgettable.	2025-11-24 21:56:00
394	1014	321	3	Beautifully crafted story.	2025-11-25 18:52:00
395	1000	344	5	\N	2025-11-25 19:04:00
396	1001	309	3	\N	2025-11-26 11:22:00
397	1010	303	3	\N	2025-11-26 12:43:00
398	1011	320	3	Pure cinematic poetry.	2025-11-26 19:03:00
399	1006	372	2	Brilliant direction and performances.	2025-11-27 01:12:00
400	1002	353	4	The cinematography alone is worth it.	2025-11-27 13:29:00
401	1023	311	4	\N	2025-11-27 14:14:00
402	1019	305	2	\N	2025-11-27 14:23:00
403	1002	360	5	Not what I expected, but still enjoyable.	2025-11-27 15:09:00
404	1018	348	4	Thought-provoking and beautifully shot.	2025-11-27 20:26:00
405	1007	341	3	\N	2025-11-28 16:47:00
406	1015	347	4	A masterpiece of arthouse cinema.	2025-11-29 21:10:00
407	1040	372	1	\N	2025-08-07 21:46:00
408	1040	341	3	\N	2025-08-17 18:27:00
409	1040	308	4	A masterpiece of arthouse cinema.	2025-09-02 17:59:00
410	1040	318	4	\N	2025-09-03 14:37:00
411	1040	348	4	\N	2025-09-15 10:56:00
412	1040	368	4	\N	2025-09-18 16:18:00
413	1040	363	4	Haunting and unforgettable.	2025-10-18 20:31:00
414	1040	303	3	The cinematography alone is worth it.	2025-11-02 12:51:00
415	1040	311	4	A masterpiece of arthouse cinema.	2025-11-23 14:50:00
416	1040	344	5	\N	2025-11-25 19:04:00
\.


--
-- Data for Name: staff; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.staff (staff_id, department_id, name, email, role_title) FROM stdin;
80	70	Chady Geo	chady.geo@mubi.hr.net	HR Director
81	70	Jhonny Morkos	jhonny.morkos@mubi.hr.net	HR Specialist
82	70	Eddy Mike	eddy.mike@mubi.hr.net	HR Recruiter
83	71	Wendy Ken	wendy.ken@mubi.ct.net	Content Director
84	71	Luca Gordon	luca.gordon@mubi.ct.net	Curator/Editor
85	71	Mike Sordo	mike.sordo@mubi.ct.net	Content Manager
86	71	Rio Sky	rio.sky@mubi.ct.net	Rights & Licensing Specialist
87	73	Andrea Arnold	cs.manager@mubi.cs.net	Support Manager
88	73	Jane Neo	jane.neo@mubi.cs.net	Senior Support Agent
89	73	Eva Grant	eva.grant@mubi.cs.net	Support Agent
90	74	Keven Jon	mkt.director@mubi.mk.net	Marketing Director
91	74	Mike Hans	mike.hans@mubi.mk.net	Campaign Coordinator
92	74	Danny Snow	danny.snow@mubi.mk.net	Marketing Manager
93	74	Bia Cole	bia.cole@mubi.mk.net	Campaign Manager
94	75	Emily Nox	emily.nox@mubi.fn.net	Finance Director
95	75	Cynthia Zoghby	cynthia.zoghby@mubi.fn.net	Billing Specialist
96	75	Aline Horkos	aline.horkos@mubi.fn.net	Finance Manager
97	75	Jane Hanna	jane.hanna@mubi.fn.net	Accounting Manager
98	72	Elie Swiss	elie.swiss@mubi.da.net	Data Director
99	72	Jordan Jeff	jordan.jeff@mubi.da.net	Data Scientist
100	72	Nick Peterson	nick.peterson@mubi.da.net	Data Engineer
101	72	Anna Bee	anna.bee@mubi.da.net	Data Analyst
\.


--
-- Data for Name: subscription; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.subscription (subscription_id, user_id, status, price, billing_period, start_date, end_date, renew_on) FROM stdin;
30	1000	active	9.99	month	2025-12-03	2026-01-03	2026-01-04
31	1001	active	9.99	month	2025-12-10	2026-01-10	2026-01-11
32	1002	active	9.99	month	2025-12-15	2026-01-15	2026-01-16
33	1003	active	9.99	month	2025-12-20	2026-01-20	2026-01-21
34	1004	active	9.99	month	2026-01-05	2026-02-05	2026-02-06
35	1005	active	99.99	year	2025-12-01	2026-12-01	2026-12-02
36	1006	active	99.99	year	2025-01-15	2026-01-15	2026-01-16
37	1007	active	99.99	year	2025-02-01	2026-02-01	2026-02-02
38	1008	canceled	9.99	month	2025-08-15	2025-09-15	\N
39	1011	canceled	9.99	month	2025-08-25	2025-09-25	\N
40	1012	canceled	99.99	year	2024-10-01	2025-10-01	\N
41	1009	payment_due	9.99	month	2025-10-10	2025-11-10	2025-11-11
42	1010	payment_due	9.99	month	2025-11-15	2025-12-15	2025-12-16
43	1013	payment_due	99.99	year	2024-11-20	2025-11-20	2025-11-21
44	1014	payment_due	9.99	month	2025-10-15	2025-11-15	2025-11-16
45	1015	active	9.99	month	2025-11-20	2025-12-20	2025-12-21
46	1016	active	9.99	month	2025-11-25	2025-12-25	2025-12-26
47	1017	active	9.99	month	2025-12-01	2026-01-01	2026-01-02
48	1018	active	9.99	month	2025-12-05	2026-01-05	2026-01-06
49	1019	active	9.99	month	2025-12-10	2026-01-10	2026-01-11
50	1020	active	9.99	month	2025-12-15	2026-01-15	2026-01-16
51	1021	active	9.99	month	2025-11-21	2025-12-21	2025-12-22
52	1022	active	9.99	month	2025-11-25	2025-12-25	2025-12-26
53	1023	active	9.99	month	2025-12-01	2026-01-01	2026-01-02
54	1024	active	9.99	month	2025-12-05	2026-01-05	2026-01-06
55	1029	active	9.99	month	2025-11-22	2025-12-22	2025-12-23
56	1031	active	9.99	month	2025-11-28	2025-12-28	2025-12-29
57	1032	active	9.99	month	2025-12-02	2026-01-02	2026-01-03
58	1036	active	9.99	month	2025-12-08	2026-01-08	2026-01-09
59	1037	active	9.99	month	2025-12-10	2026-01-10	2026-01-11
60	1025	active	99.99	year	2025-06-10	2026-06-10	2026-06-11
61	1026	active	99.99	year	2025-06-15	2026-06-15	2026-06-16
62	1027	active	99.99	year	2025-07-01	2026-07-01	2026-07-02
63	1028	active	99.99	year	2025-07-15	2026-07-15	2026-07-16
64	1030	active	99.99	year	2025-08-01	2026-08-01	2026-08-02
65	1033	payment_due	9.99	month	2025-10-05	2025-11-05	2025-11-06
66	1034	payment_due	9.99	month	2025-10-17	2025-11-17	2025-11-18
67	1035	payment_due	99.99	year	2024-11-25	2025-11-25	2025-11-26
68	1038	canceled	9.99	month	2025-07-15	2025-08-15	\N
69	1039	canceled	99.99	year	2024-08-20	2025-08-20	\N
70	1040	active	9.99	month	2025-12-03	2026-01-03	2026-01-04
\.


--
-- Data for Name: viewing; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.viewing (viewing_id, user_id, film_id, device_id, started_at, completed_at) FROM stdin;
50	1016	374	63	2025-08-01 14:28:00	\N
51	1003	305	43	2025-08-01 15:08:00	2025-08-01 17:06:00
52	1028	309	75	2025-08-01 18:03:00	2025-08-01 20:34:00
53	1031	305	85	2025-08-02 11:31:00	2025-08-02 13:15:00
54	1023	307	70	2025-08-02 11:34:00	2025-08-02 13:48:00
55	1028	335	75	2025-08-02 13:02:00	\N
56	1022	354	69	2025-08-02 15:59:00	2025-08-02 18:04:00
57	1034	367	93	2025-08-02 21:32:00	2025-08-02 23:33:00
58	1005	350	45	2025-08-04 15:34:00	2025-08-04 18:23:00
59	1020	312	78	2025-08-04 19:42:00	2025-08-04 22:27:00
60	1011	357	51	2025-08-04 22:09:00	2025-08-05 00:21:00
61	1014	309	54	2025-08-05 17:13:00	2025-08-05 18:37:00
62	1028	306	75	2025-08-06 11:03:00	2025-08-06 13:15:00
63	1018	303	65	2025-08-06 12:15:00	2025-08-06 15:11:00
64	1002	376	42	2025-08-06 12:55:00	2025-08-06 14:33:00
65	1037	308	96	2025-08-07 09:38:00	2025-08-07 11:59:00
66	1030	344	84	2025-08-07 10:13:00	2025-08-07 12:31:00
67	1004	312	44	2025-08-07 14:20:00	2025-08-07 17:11:00
68	1003	376	43	2025-08-07 14:33:00	\N
69	1000	372	56	2025-08-07 18:59:00	2025-08-07 21:10:00
70	1026	305	73	2025-08-07 22:50:00	2025-08-08 01:24:00
71	1037	302	97	2025-08-08 12:31:00	\N
72	1022	304	69	2025-08-08 12:55:00	2025-08-08 14:40:00
73	1026	362	73	2025-08-08 16:01:00	2025-08-08 18:58:00
74	1018	330	65	2025-08-09 11:46:00	2025-08-09 13:46:00
75	1022	372	69	2025-08-10 09:27:00	2025-08-10 12:16:00
76	1030	339	84	2025-08-10 12:25:00	2025-08-10 13:50:00
77	1032	321	89	2025-08-10 21:48:00	\N
78	1019	340	66	2025-08-11 09:28:00	2025-08-11 10:53:00
79	1018	312	77	2025-08-11 16:36:00	\N
80	1021	365	68	2025-08-12 17:48:00	2025-08-12 19:12:00
81	1035	326	92	2025-08-13 19:45:00	2025-08-13 21:28:00
82	1010	360	61	2025-08-13 21:24:00	2025-08-13 23:21:00
83	1006	307	59	2025-08-13 22:45:00	\N
84	1015	308	62	2025-08-14 09:30:00	2025-08-14 12:31:00
85	1007	326	47	2025-08-14 14:30:00	2025-08-14 16:36:00
86	1005	316	45	2025-08-14 16:31:00	2025-08-14 18:45:00
87	1014	306	54	2025-08-14 20:12:00	\N
88	1020	311	78	2025-08-15 10:52:00	2025-08-15 12:14:00
89	1034	301	91	2025-08-15 11:46:00	2025-08-15 13:09:00
90	1021	311	68	2025-08-15 11:57:00	2025-08-15 14:08:00
91	1011	318	51	2025-08-15 12:41:00	2025-08-15 15:22:00
92	1023	303	70	2025-08-15 18:33:00	2025-08-15 21:10:00
93	1025	376	80	2025-08-16 11:34:00	2025-08-16 14:25:00
94	1009	312	60	2025-08-16 11:35:00	2025-08-16 12:53:00
95	1027	327	74	2025-08-16 19:52:00	2025-08-16 22:00:00
96	1001	349	57	2025-08-17 10:18:00	2025-08-17 13:22:00
97	1010	353	61	2025-08-17 14:22:00	2025-08-17 16:02:00
98	1000	341	40	2025-08-17 15:31:00	2025-08-17 17:31:00
99	1034	363	93	2025-08-17 16:52:00	2025-08-17 19:37:00
100	1021	307	68	2025-08-18 14:23:00	\N
101	1007	353	47	2025-08-18 16:10:00	2025-08-18 19:06:00
102	1009	357	60	2025-08-18 20:54:00	2025-08-18 22:19:00
103	1035	375	92	2025-08-19 09:32:00	2025-08-19 11:41:00
104	1027	325	82	2025-08-19 14:59:00	2025-08-19 17:57:00
105	1018	324	77	2025-08-19 16:52:00	2025-08-19 18:16:00
106	1034	307	93	2025-08-19 21:57:00	2025-08-19 23:19:00
107	1033	366	90	2025-08-20 10:21:00	2025-08-20 13:18:00
108	1003	336	43	2025-08-20 10:28:00	2025-08-20 13:16:00
109	1024	341	71	2025-08-20 11:49:00	\N
110	1026	342	73	2025-08-20 15:26:00	2025-08-20 18:19:00
111	1032	309	89	2025-08-20 16:57:00	2025-08-20 19:00:00
112	1009	311	60	2025-08-20 19:23:00	2025-08-20 21:58:00
113	1029	336	83	2025-08-21 10:48:00	2025-08-21 13:26:00
114	1010	326	50	2025-08-21 11:55:00	2025-08-21 14:15:00
115	1009	300	60	2025-08-21 17:09:00	2025-08-21 19:40:00
116	1014	364	54	2025-08-21 17:33:00	2025-08-21 18:51:00
117	1002	318	42	2025-08-21 20:11:00	2025-08-21 22:48:00
118	1035	314	92	2025-08-21 22:04:00	2025-08-22 00:14:00
119	1031	351	85	2025-08-21 22:20:00	2025-08-22 00:03:00
120	1037	327	97	2025-08-21 22:21:00	\N
121	1011	355	51	2025-08-21 22:59:00	\N
122	1009	375	60	2025-08-22 10:26:00	2025-08-22 13:06:00
123	1011	362	51	2025-08-22 11:18:00	2025-08-22 13:39:00
124	1034	300	91	2025-08-22 15:12:00	\N
125	1006	325	59	2025-08-22 20:25:00	\N
126	1036	373	95	2025-08-23 14:08:00	\N
127	1011	360	51	2025-08-23 14:48:00	2025-08-23 17:20:00
128	1023	335	70	2025-08-23 15:17:00	\N
129	1016	301	63	2025-08-23 16:14:00	2025-08-23 18:23:00
130	1004	300	44	2025-08-23 17:44:00	2025-08-23 19:42:00
131	1028	304	75	2025-08-23 18:14:00	2025-08-23 20:01:00
132	1037	304	96	2025-08-24 08:04:00	2025-08-24 10:03:00
133	1027	359	82	2025-08-24 14:54:00	2025-08-24 16:44:00
134	1017	352	64	2025-08-24 17:58:00	\N
135	1015	319	76	2025-08-25 15:00:00	\N
136	1019	303	66	2025-08-25 15:20:00	\N
137	1007	307	47	2025-08-25 16:30:00	\N
138	1001	325	57	2025-08-25 17:33:00	2025-08-25 18:57:00
139	1035	308	92	2025-08-25 20:21:00	2025-08-25 22:09:00
140	1026	303	73	2025-08-26 11:50:00	2025-08-26 13:25:00
141	1003	347	43	2025-08-26 13:25:00	2025-08-26 15:04:00
142	1014	307	54	2025-08-26 14:47:00	2025-08-26 17:22:00
143	1028	329	75	2025-08-26 16:06:00	2025-08-26 18:10:00
144	1015	331	76	2025-08-27 08:27:00	\N
145	1021	313	68	2025-08-27 09:39:00	2025-08-27 12:08:00
146	1007	312	47	2025-08-27 15:06:00	\N
147	1016	311	63	2025-08-27 15:18:00	2025-08-27 17:24:00
148	1031	359	85	2025-08-27 18:08:00	2025-08-27 20:23:00
149	1009	335	49	2025-08-27 21:29:00	2025-08-28 00:01:00
150	1028	347	75	2025-08-28 08:54:00	2025-08-28 10:31:00
151	1028	301	75	2025-08-28 10:39:00	2025-08-28 13:01:00
152	1032	306	88	2025-08-29 09:37:00	\N
153	1027	301	74	2025-08-29 15:25:00	2025-08-29 17:14:00
154	1022	317	69	2025-08-29 16:04:00	\N
155	1029	342	83	2025-08-29 21:21:00	2025-08-30 00:19:00
156	1027	365	74	2025-08-30 13:36:00	2025-08-30 15:58:00
157	1014	363	54	2025-08-30 14:25:00	2025-08-30 17:17:00
158	1022	301	69	2025-08-30 16:18:00	2025-08-30 18:00:00
159	1019	338	66	2025-08-30 20:27:00	2025-08-30 23:09:00
160	1017	371	64	2025-08-31 09:39:00	2025-08-31 11:25:00
161	1020	317	67	2025-08-31 10:37:00	2025-08-31 13:02:00
162	1037	322	96	2025-08-31 11:43:00	2025-08-31 14:00:00
163	1017	301	64	2025-08-31 18:50:00	2025-08-31 21:46:00
164	1011	361	51	2025-09-01 09:56:00	2025-09-01 11:35:00
165	1032	338	89	2025-09-01 14:42:00	\N
166	1006	364	46	2025-09-02 08:59:00	\N
167	1000	308	56	2025-09-02 15:47:00	2025-09-02 17:47:00
168	1024	365	71	2025-09-02 15:49:00	2025-09-02 17:10:00
169	1004	311	44	2025-09-02 16:17:00	2025-09-02 18:35:00
170	1027	338	82	2025-09-02 22:48:00	2025-09-03 01:46:00
171	1000	318	40	2025-09-03 11:37:00	2025-09-03 13:52:00
172	1009	366	60	2025-09-03 14:34:00	2025-09-03 16:33:00
173	1002	305	42	2025-09-04 10:23:00	2025-09-04 13:00:00
174	1024	302	71	2025-09-05 08:09:00	2025-09-05 10:22:00
175	1020	301	78	2025-09-05 08:16:00	2025-09-05 10:53:00
176	1022	363	69	2025-09-05 11:43:00	2025-09-05 13:28:00
177	1023	351	70	2025-09-05 15:49:00	2025-09-05 17:31:00
178	1023	348	70	2025-09-05 19:10:00	2025-09-05 20:55:00
179	1006	332	59	2025-09-06 14:44:00	2025-09-06 16:41:00
180	1025	305	80	2025-09-06 15:33:00	\N
181	1004	306	44	2025-09-06 19:34:00	2025-09-06 22:32:00
182	1022	368	69	2025-09-06 21:23:00	\N
183	1010	312	50	2025-09-07 08:33:00	2025-09-07 11:11:00
184	1033	367	90	2025-09-07 09:26:00	2025-09-07 11:27:00
185	1037	301	96	2025-09-07 11:25:00	2025-09-07 13:26:00
186	1023	302	70	2025-09-07 12:10:00	2025-09-07 13:54:00
187	1034	353	93	2025-09-07 14:37:00	2025-09-07 17:20:00
188	1010	333	61	2025-09-07 17:06:00	2025-09-07 19:09:00
189	1020	371	67	2025-09-07 19:47:00	2025-09-07 22:01:00
190	1023	301	70	2025-09-07 22:36:00	2025-09-08 01:28:00
191	1034	373	93	2025-09-08 08:35:00	\N
192	1015	361	62	2025-09-08 19:33:00	2025-09-08 21:38:00
193	1026	315	81	2025-09-08 20:14:00	2025-09-08 22:10:00
194	1011	308	51	2025-09-08 22:21:00	2025-09-09 01:03:00
195	1035	337	92	2025-09-09 09:13:00	2025-09-09 11:35:00
196	1011	353	51	2025-09-09 09:28:00	2025-09-09 11:46:00
197	1031	313	85	2025-09-09 15:26:00	2025-09-09 17:18:00
198	1034	304	91	2025-09-09 20:58:00	\N
199	1022	305	69	2025-09-09 22:50:00	\N
200	1025	300	79	2025-09-10 10:41:00	2025-09-10 12:32:00
201	1028	350	75	2025-09-10 12:04:00	\N
202	1025	306	72	2025-09-10 13:36:00	2025-09-10 16:05:00
203	1022	355	69	2025-09-10 13:41:00	2025-09-10 16:12:00
204	1000	332	56	2025-09-10 19:52:00	\N
205	1034	331	93	2025-09-10 22:10:00	2025-09-11 00:38:00
206	1029	346	83	2025-09-11 08:31:00	2025-09-11 09:59:00
207	1007	300	47	2025-09-11 08:44:00	2025-09-11 11:19:00
208	1018	362	65	2025-09-11 11:32:00	2025-09-11 13:00:00
209	1023	333	70	2025-09-11 12:12:00	2025-09-11 13:49:00
210	1001	363	41	2025-09-11 14:45:00	2025-09-11 17:44:00
211	1022	313	69	2025-09-11 15:31:00	2025-09-11 18:07:00
212	1020	352	78	2025-09-11 21:03:00	\N
213	1014	322	54	2025-09-12 13:08:00	2025-09-12 16:03:00
214	1026	331	81	2025-09-12 17:33:00	2025-09-12 20:26:00
215	1036	361	95	2025-09-12 19:32:00	2025-09-12 22:24:00
216	1037	349	96	2025-09-12 22:07:00	\N
217	1021	312	68	2025-09-13 14:14:00	\N
218	1021	323	68	2025-09-13 17:36:00	2025-09-13 20:00:00
219	1010	313	50	2025-09-13 20:55:00	2025-09-13 23:08:00
220	1031	375	85	2025-09-14 09:41:00	\N
221	1034	312	91	2025-09-14 11:15:00	\N
222	1007	373	47	2025-09-14 20:04:00	2025-09-14 22:19:00
223	1005	371	45	2025-09-14 22:41:00	2025-09-15 00:08:00
224	1000	348	56	2025-09-15 09:01:00	2025-09-15 10:27:00
225	1020	310	78	2025-09-15 14:32:00	2025-09-15 16:36:00
226	1033	351	90	2025-09-15 19:39:00	2025-09-15 22:15:00
227	1024	320	71	2025-09-15 19:44:00	2025-09-15 21:58:00
228	1024	301	71	2025-09-15 20:42:00	2025-09-15 23:38:00
229	1019	348	66	2025-09-16 12:34:00	2025-09-16 14:06:00
230	1035	301	92	2025-09-16 19:25:00	\N
231	1007	323	47	2025-09-17 10:14:00	2025-09-17 12:14:00
232	1004	366	44	2025-09-17 10:41:00	2025-09-17 12:09:00
233	1037	303	96	2025-09-17 10:51:00	2025-09-17 13:12:00
234	1011	305	51	2025-09-17 11:13:00	2025-09-17 13:19:00
235	1007	303	47	2025-09-17 15:03:00	2025-09-17 17:42:00
236	1021	335	68	2025-09-18 09:54:00	2025-09-18 12:49:00
237	1000	368	56	2025-09-18 13:40:00	2025-09-18 16:11:00
238	1037	352	97	2025-09-18 15:17:00	2025-09-18 17:41:00
239	1001	300	57	2025-09-19 12:05:00	2025-09-19 14:41:00
240	1029	312	83	2025-09-19 14:38:00	2025-09-19 16:43:00
241	1026	324	73	2025-09-19 16:36:00	2025-09-19 18:59:00
242	1014	357	54	2025-09-19 18:19:00	2025-09-19 21:17:00
243	1026	329	73	2025-09-19 20:02:00	2025-09-19 22:34:00
244	1010	334	50	2025-09-20 08:05:00	2025-09-20 09:52:00
245	1024	339	71	2025-09-20 11:26:00	2025-09-20 13:28:00
246	1021	362	68	2025-09-20 17:12:00	2025-09-20 18:54:00
247	1025	309	79	2025-09-20 20:54:00	2025-09-20 22:42:00
248	1020	330	67	2025-09-21 08:10:00	2025-09-21 09:58:00
249	1002	373	42	2025-09-21 19:44:00	2025-09-21 22:36:00
250	1033	327	90	2025-09-22 11:05:00	2025-09-22 12:33:00
251	1018	301	77	2025-09-22 12:21:00	2025-09-22 14:24:00
252	1027	330	82	2025-09-22 12:45:00	2025-09-22 14:47:00
253	1018	300	65	2025-09-22 12:56:00	2025-09-22 15:01:00
254	1010	374	50	2025-09-22 13:47:00	2025-09-22 15:54:00
255	1009	316	49	2025-09-23 09:24:00	\N
256	1017	339	64	2025-09-23 10:29:00	2025-09-23 12:20:00
257	1031	370	85	2025-09-23 12:22:00	2025-09-23 14:14:00
258	1021	308	68	2025-09-23 14:59:00	2025-09-23 16:31:00
259	1031	346	85	2025-09-23 20:44:00	2025-09-23 22:05:00
260	1033	322	90	2025-09-23 20:50:00	2025-09-23 23:24:00
261	1035	341	92	2025-09-25 18:04:00	2025-09-25 19:27:00
262	1031	311	85	2025-09-25 18:06:00	2025-09-25 20:39:00
263	1036	346	94	2025-09-26 09:48:00	\N
264	1032	371	88	2025-09-26 10:17:00	\N
265	1023	349	70	2025-09-26 15:09:00	2025-09-26 18:03:00
266	1021	314	68	2025-09-26 16:49:00	2025-09-26 19:39:00
267	1003	340	43	2025-09-26 19:12:00	2025-09-26 21:57:00
268	1016	303	63	2025-09-26 20:37:00	2025-09-26 22:05:00
269	1020	302	78	2025-09-27 15:19:00	\N
270	1026	336	73	2025-09-27 18:29:00	2025-09-27 20:31:00
271	1021	306	68	2025-09-27 19:38:00	2025-09-27 22:22:00
272	1010	340	61	2025-09-27 19:38:00	2025-09-27 21:09:00
273	1007	301	47	2025-09-27 22:32:00	2025-09-28 00:45:00
274	1011	366	51	2025-09-28 12:30:00	\N
275	1028	346	75	2025-09-28 13:27:00	2025-09-28 15:04:00
276	1016	312	63	2025-09-28 15:27:00	2025-09-28 17:46:00
277	1031	328	85	2025-09-28 19:18:00	2025-09-28 21:31:00
278	1009	324	60	2025-09-28 21:49:00	2025-09-28 23:29:00
279	1015	371	62	2025-09-28 22:49:00	\N
280	1034	339	91	2025-09-29 10:27:00	2025-09-29 12:36:00
281	1023	300	70	2025-09-29 15:40:00	2025-09-29 18:23:00
282	1019	317	66	2025-09-29 20:44:00	2025-09-29 23:45:00
283	1016	333	63	2025-09-29 21:09:00	2025-09-29 23:50:00
284	1014	356	54	2025-09-30 10:32:00	2025-09-30 13:03:00
285	1033	308	90	2025-09-30 11:26:00	\N
286	1022	373	69	2025-09-30 12:10:00	2025-09-30 14:24:00
287	1037	368	97	2025-09-30 16:20:00	\N
288	1034	316	93	2025-10-01 16:59:00	2025-10-01 18:49:00
289	1035	325	92	2025-10-01 19:08:00	2025-10-01 21:23:00
290	1009	304	49	2025-10-01 20:16:00	2025-10-01 22:42:00
291	1035	376	92	2025-10-01 21:48:00	\N
292	1015	321	62	2025-10-02 08:01:00	2025-10-02 09:37:00
293	1028	303	75	2025-10-02 11:23:00	2025-10-02 13:26:00
294	1033	359	90	2025-10-02 15:44:00	2025-10-02 17:22:00
295	1033	358	90	2025-10-02 20:57:00	2025-10-02 23:27:00
296	1019	306	66	2025-10-03 09:46:00	2025-10-03 11:23:00
297	1006	323	46	2025-10-03 11:44:00	2025-10-03 13:28:00
298	1003	312	43	2025-10-03 16:17:00	2025-10-03 18:31:00
299	1007	313	47	2025-10-03 22:07:00	2025-10-04 00:43:00
300	1034	354	93	2025-10-03 22:30:00	2025-10-04 01:04:00
301	1016	313	63	2025-10-04 13:36:00	2025-10-04 15:07:00
302	1026	309	73	2025-10-04 14:29:00	2025-10-04 17:16:00
303	1018	347	77	2025-10-04 19:06:00	2025-10-04 21:18:00
304	1017	303	64	2025-10-04 19:08:00	2025-10-04 20:38:00
305	1029	352	83	2025-10-04 22:46:00	2025-10-05 00:19:00
306	1025	340	72	2025-10-05 13:05:00	2025-10-05 15:46:00
307	1006	305	46	2025-10-05 15:54:00	2025-10-05 18:37:00
308	1034	332	91	2025-10-05 20:49:00	2025-10-05 22:07:00
309	1032	372	88	2025-10-05 21:43:00	2025-10-05 23:10:00
310	1037	345	97	2025-10-06 08:49:00	2025-10-06 11:04:00
311	1006	343	59	2025-10-06 15:15:00	2025-10-06 16:58:00
312	1037	369	97	2025-10-06 17:57:00	\N
313	1016	365	63	2025-10-06 19:18:00	2025-10-06 20:51:00
314	1030	359	84	2025-10-07 16:09:00	\N
315	1003	373	43	2025-10-08 09:15:00	2025-10-08 10:37:00
316	1029	354	83	2025-10-08 10:43:00	2025-10-08 13:39:00
317	1014	330	54	2025-10-08 13:33:00	\N
318	1035	309	92	2025-10-08 15:19:00	2025-10-08 16:59:00
319	1035	358	92	2025-10-08 15:38:00	2025-10-08 18:18:00
320	1029	314	83	2025-10-08 16:25:00	\N
321	1035	319	92	2025-10-08 17:20:00	2025-10-08 19:23:00
322	1004	305	44	2025-10-09 10:14:00	\N
323	1034	340	93	2025-10-09 13:01:00	2025-10-09 14:52:00
324	1004	356	44	2025-10-09 14:29:00	2025-10-09 17:23:00
325	1009	318	60	2025-10-09 21:54:00	2025-10-10 00:13:00
326	1035	360	92	2025-10-10 09:48:00	2025-10-10 11:25:00
327	1024	303	71	2025-10-10 12:16:00	2025-10-10 13:39:00
328	1010	308	50	2025-10-10 17:32:00	2025-10-10 20:16:00
329	1017	306	64	2025-10-11 09:09:00	\N
330	1010	305	50	2025-10-11 10:15:00	\N
331	1032	323	89	2025-10-11 11:03:00	\N
332	1024	370	71	2025-10-11 12:15:00	\N
333	1028	370	75	2025-10-11 18:24:00	\N
334	1005	359	45	2025-10-11 18:34:00	2025-10-11 20:32:00
335	1000	354	40	2025-10-12 15:02:00	\N
336	1017	334	64	2025-10-12 19:50:00	2025-10-12 22:44:00
337	1006	306	46	2025-10-12 21:08:00	2025-10-12 23:02:00
338	1024	325	71	2025-10-12 22:34:00	2025-10-13 00:08:00
339	1022	331	69	2025-10-13 12:49:00	2025-10-13 15:27:00
340	1032	305	89	2025-10-13 13:26:00	2025-10-13 16:21:00
341	1006	357	46	2025-10-13 18:19:00	2025-10-13 20:47:00
342	1032	310	88	2025-10-14 09:33:00	\N
343	1035	364	92	2025-10-14 09:38:00	2025-10-14 12:37:00
344	1019	304	66	2025-10-14 17:45:00	2025-10-14 19:25:00
345	1027	343	82	2025-10-14 22:47:00	2025-10-15 01:06:00
346	1036	337	95	2025-10-15 10:44:00	2025-10-15 13:10:00
347	1024	356	71	2025-10-15 15:37:00	2025-10-15 17:33:00
348	1035	343	92	2025-10-15 18:59:00	2025-10-15 21:40:00
349	1036	307	95	2025-10-15 20:15:00	2025-10-15 22:17:00
350	1034	309	91	2025-10-16 09:43:00	2025-10-16 11:40:00
351	1031	308	85	2025-10-16 18:41:00	2025-10-16 20:34:00
352	1036	357	94	2025-10-17 13:45:00	2025-10-17 16:30:00
353	1003	310	43	2025-10-17 15:12:00	2025-10-17 17:13:00
354	1010	370	61	2025-10-17 19:28:00	\N
355	1021	304	68	2025-10-17 20:03:00	2025-10-17 21:59:00
356	1030	313	84	2025-10-18 08:38:00	2025-10-18 10:29:00
357	1024	373	71	2025-10-18 08:53:00	\N
358	1000	363	40	2025-10-18 18:12:00	2025-10-18 19:57:00
359	1009	337	49	2025-10-19 11:57:00	\N
360	1010	349	50	2025-10-19 12:16:00	\N
361	1003	332	43	2025-10-19 15:49:00	\N
362	1006	337	59	2025-10-19 16:32:00	\N
363	1015	312	76	2025-10-20 13:06:00	\N
364	1025	313	80	2025-10-20 20:33:00	2025-10-20 23:16:00
365	1037	315	96	2025-10-20 21:32:00	2025-10-20 23:19:00
366	1034	303	91	2025-10-21 08:14:00	2025-10-21 09:38:00
367	1035	310	92	2025-10-21 08:44:00	2025-10-21 10:13:00
368	1036	310	95	2025-10-21 13:51:00	2025-10-21 16:26:00
369	1002	334	42	2025-10-21 16:18:00	2025-10-21 18:10:00
370	1025	328	79	2025-10-21 20:28:00	\N
371	1035	345	92	2025-10-21 22:49:00	2025-10-22 01:49:00
372	1035	305	92	2025-10-22 08:46:00	2025-10-22 11:07:00
373	1028	305	75	2025-10-22 09:45:00	2025-10-22 11:31:00
374	1026	312	81	2025-10-22 10:51:00	2025-10-22 12:58:00
375	1025	308	80	2025-10-22 19:53:00	2025-10-22 21:35:00
376	1020	306	67	2025-10-22 20:48:00	2025-10-22 22:24:00
377	1019	300	66	2025-10-23 13:28:00	2025-10-23 16:22:00
378	1007	344	47	2025-10-23 17:16:00	2025-10-23 18:47:00
379	1033	303	90	2025-10-23 22:58:00	2025-10-24 01:51:00
380	1019	368	66	2025-10-24 08:55:00	2025-10-24 11:49:00
381	1026	360	73	2025-10-24 10:31:00	2025-10-24 12:39:00
382	1016	320	63	2025-10-24 13:26:00	2025-10-24 15:50:00
383	1011	325	51	2025-10-25 14:57:00	\N
384	1029	374	83	2025-10-25 16:33:00	2025-10-25 19:31:00
385	1011	309	51	2025-10-25 18:06:00	2025-10-25 20:22:00
386	1023	367	70	2025-10-25 18:08:00	2025-10-25 19:53:00
387	1017	342	64	2025-10-25 20:52:00	\N
388	1022	306	69	2025-10-25 21:31:00	\N
389	1001	310	57	2025-10-26 11:59:00	2025-10-26 13:41:00
390	1026	354	73	2025-10-27 10:09:00	\N
391	1034	369	91	2025-10-27 10:17:00	2025-10-27 12:22:00
392	1024	344	71	2025-10-27 13:19:00	2025-10-27 14:41:00
393	1036	303	95	2025-10-27 17:33:00	2025-10-27 19:40:00
394	1028	369	75	2025-10-28 12:57:00	2025-10-28 15:14:00
395	1032	362	88	2025-10-28 13:49:00	2025-10-28 15:09:00
396	1004	308	44	2025-10-28 18:10:00	2025-10-28 19:42:00
397	1014	302	54	2025-10-28 21:14:00	2025-10-28 23:01:00
398	1003	372	43	2025-10-28 21:53:00	2025-10-29 00:28:00
399	1025	319	80	2025-10-29 10:09:00	2025-10-29 12:07:00
400	1016	310	63	2025-10-29 15:31:00	2025-10-29 18:00:00
401	1006	322	46	2025-10-29 18:47:00	2025-10-29 20:30:00
402	1029	333	83	2025-10-29 20:24:00	\N
403	1035	350	92	2025-10-29 21:51:00	2025-10-29 23:25:00
404	1000	356	40	2025-10-29 22:54:00	\N
405	1033	355	90	2025-10-30 09:17:00	2025-10-30 12:16:00
406	1005	303	58	2025-10-30 11:47:00	2025-10-30 13:38:00
407	1017	319	64	2025-10-30 12:00:00	2025-10-30 13:36:00
408	1019	302	66	2025-10-31 08:16:00	2025-10-31 10:56:00
409	1016	351	63	2025-10-31 08:42:00	2025-10-31 10:29:00
410	1035	338	92	2025-10-31 15:34:00	2025-10-31 17:48:00
411	1004	358	44	2025-10-31 15:54:00	2025-10-31 18:35:00
412	1005	309	45	2025-10-31 19:42:00	2025-10-31 21:02:00
413	1019	329	66	2025-11-01 09:03:00	2025-11-01 11:27:00
414	1024	321	71	2025-11-01 09:14:00	2025-11-01 11:15:00
415	1001	324	57	2025-11-01 11:13:00	2025-11-01 13:59:00
416	1031	350	85	2025-11-01 12:19:00	\N
417	1027	311	82	2025-11-01 13:33:00	\N
418	1031	314	85	2025-11-01 13:51:00	2025-11-01 16:28:00
419	1023	306	70	2025-11-01 15:12:00	\N
420	1011	306	51	2025-11-01 15:23:00	2025-11-01 17:56:00
421	1025	315	79	2025-11-01 15:33:00	\N
422	1024	310	71	2025-11-01 15:52:00	2025-11-01 17:41:00
423	1002	337	42	2025-11-02 08:54:00	2025-11-02 10:52:00
424	1000	303	56	2025-11-02 10:01:00	2025-11-02 12:24:00
425	1001	306	57	2025-11-02 15:47:00	2025-11-02 18:13:00
426	1017	356	64	2025-11-02 17:19:00	2025-11-02 19:19:00
427	1004	345	44	2025-11-03 13:25:00	2025-11-03 14:53:00
428	1024	334	71	2025-11-03 17:07:00	2025-11-03 19:49:00
429	1036	320	95	2025-11-03 19:21:00	2025-11-03 21:05:00
430	1016	308	63	2025-11-04 10:14:00	2025-11-04 11:42:00
431	1030	322	86	2025-11-04 13:42:00	2025-11-04 15:54:00
432	1004	307	44	2025-11-04 18:32:00	2025-11-04 21:34:00
433	1035	349	92	2025-11-04 19:59:00	2025-11-04 21:45:00
434	1014	367	54	2025-11-04 20:30:00	2025-11-04 22:42:00
435	1002	370	42	2025-11-05 17:02:00	2025-11-05 19:26:00
436	1027	302	74	2025-11-05 22:01:00	2025-11-06 00:02:00
437	1034	343	91	2025-11-06 11:32:00	2025-11-06 14:21:00
438	1015	326	62	2025-11-06 12:38:00	2025-11-06 15:34:00
439	1010	342	50	2025-11-06 13:41:00	2025-11-06 15:01:00
440	1024	343	71	2025-11-06 21:30:00	2025-11-07 00:11:00
441	1018	304	65	2025-11-07 09:58:00	2025-11-07 11:50:00
442	1022	310	69	2025-11-07 21:58:00	2025-11-07 23:45:00
443	1003	301	43	2025-11-08 11:58:00	2025-11-08 13:27:00
444	1018	369	77	2025-11-08 12:06:00	2025-11-08 15:02:00
445	1019	311	66	2025-11-08 14:48:00	2025-11-08 16:34:00
446	1002	321	42	2025-11-08 17:10:00	\N
447	1017	364	64	2025-11-08 18:07:00	2025-11-08 20:13:00
448	1005	326	45	2025-11-08 20:23:00	2025-11-08 23:24:00
449	1006	302	59	2025-11-09 17:57:00	2025-11-09 20:00:00
450	1009	329	60	2025-11-09 20:35:00	\N
451	1029	339	83	2025-11-10 15:16:00	2025-11-10 18:00:00
452	1017	358	64	2025-11-10 17:38:00	2025-11-10 19:20:00
453	1032	359	88	2025-11-11 15:46:00	2025-11-11 17:16:00
454	1027	313	74	2025-11-11 19:34:00	2025-11-11 21:56:00
455	1002	301	42	2025-11-11 20:38:00	2025-11-11 22:33:00
456	1033	345	90	2025-11-12 09:31:00	\N
457	1024	313	71	2025-11-12 11:35:00	\N
458	1028	317	75	2025-11-12 12:35:00	2025-11-12 15:14:00
459	1003	304	43	2025-11-12 17:15:00	2025-11-12 18:41:00
460	1022	339	69	2025-11-12 18:21:00	2025-11-12 21:09:00
461	1011	328	51	2025-11-13 15:52:00	2025-11-13 18:41:00
462	1017	307	64	2025-11-13 17:28:00	\N
463	1023	339	70	2025-11-13 18:15:00	2025-11-13 19:46:00
464	1027	316	82	2025-11-13 21:30:00	2025-11-13 23:00:00
465	1002	365	42	2025-11-14 09:11:00	2025-11-14 11:50:00
466	1015	350	76	2025-11-14 10:51:00	2025-11-14 13:24:00
467	1037	328	97	2025-11-14 12:23:00	2025-11-14 15:23:00
468	1002	309	42	2025-11-14 20:41:00	2025-11-14 22:34:00
469	1005	301	58	2025-11-15 12:05:00	2025-11-15 13:29:00
470	1033	304	90	2025-11-15 19:48:00	2025-11-15 21:56:00
471	1014	303	54	2025-11-15 21:44:00	2025-11-15 23:49:00
472	1007	329	47	2025-11-15 22:50:00	\N
473	1034	361	93	2025-11-16 09:06:00	2025-11-16 11:25:00
474	1015	345	62	2025-11-16 12:59:00	2025-11-16 15:19:00
475	1018	309	77	2025-11-16 13:21:00	\N
476	1026	327	73	2025-11-16 20:23:00	2025-11-16 22:49:00
477	1033	300	90	2025-11-16 21:37:00	2025-11-17 00:09:00
478	1030	303	84	2025-11-17 15:25:00	2025-11-17 17:12:00
479	1036	336	95	2025-11-17 19:26:00	2025-11-17 21:21:00
480	1022	376	69	2025-11-17 21:15:00	2025-11-17 22:46:00
481	1034	366	93	2025-11-17 22:56:00	2025-11-18 01:48:00
482	1026	375	81	2025-11-18 08:47:00	2025-11-18 11:10:00
483	1030	331	84	2025-11-18 15:42:00	2025-11-18 18:21:00
484	1001	340	57	2025-11-18 19:18:00	2025-11-18 21:17:00
485	1014	305	54	2025-11-18 20:57:00	2025-11-18 23:36:00
486	1024	304	71	2025-11-19 09:49:00	2025-11-19 12:27:00
487	1019	352	66	2025-11-19 09:53:00	2025-11-19 12:46:00
488	1021	301	68	2025-11-19 17:02:00	2025-11-19 19:49:00
489	1032	355	89	2025-11-20 08:18:00	2025-11-20 11:20:00
490	1002	340	42	2025-11-20 15:20:00	2025-11-20 17:52:00
491	1026	306	81	2025-11-20 18:03:00	2025-11-20 19:22:00
492	1019	315	66	2025-11-20 20:44:00	\N
493	1031	374	85	2025-11-21 09:53:00	2025-11-21 12:55:00
494	1035	312	92	2025-11-21 09:59:00	2025-11-21 12:15:00
495	1021	300	68	2025-11-21 16:13:00	2025-11-21 17:51:00
496	1001	371	57	2025-11-21 20:17:00	2025-11-21 22:49:00
497	1026	361	81	2025-11-22 10:08:00	\N
498	1004	352	44	2025-11-22 12:21:00	2025-11-22 14:49:00
499	1002	328	42	2025-11-22 15:11:00	2025-11-22 16:44:00
500	1020	307	78	2025-11-22 20:59:00	\N
501	1000	311	40	2025-11-23 11:47:00	2025-11-23 14:05:00
502	1006	308	46	2025-11-23 19:32:00	2025-11-23 22:04:00
503	1005	310	45	2025-11-24 15:22:00	2025-11-24 17:24:00
504	1014	319	54	2025-11-24 19:32:00	2025-11-24 21:16:00
505	1000	344	56	2025-11-25 16:05:00	2025-11-25 18:55:00
506	1014	321	54	2025-11-25 16:56:00	2025-11-25 18:20:00
507	1001	309	41	2025-11-26 08:28:00	2025-11-26 10:37:00
508	1010	303	50	2025-11-26 10:03:00	2025-11-26 11:49:00
509	1011	320	51	2025-11-26 16:03:00	2025-11-26 18:41:00
510	1006	372	46	2025-11-26 22:06:00	2025-11-27 00:30:00
511	1023	311	70	2025-11-27 10:25:00	2025-11-27 13:21:00
512	1002	353	42	2025-11-27 10:56:00	2025-11-27 13:23:00
513	1019	305	66	2025-11-27 11:34:00	2025-11-27 13:36:00
514	1002	360	42	2025-11-27 13:14:00	2025-11-27 14:48:00
515	1018	348	65	2025-11-27 17:28:00	2025-11-27 20:10:00
516	1007	341	47	2025-11-28 13:50:00	2025-11-28 16:01:00
517	1015	347	76	2025-11-29 18:24:00	2025-11-29 21:01:00
518	1040	372	101	2025-08-07 18:59:00	2025-08-07 21:10:00
519	1040	341	100	2025-08-17 15:31:00	2025-08-17 17:31:00
520	1040	308	101	2025-09-02 15:47:00	2025-09-02 17:47:00
521	1040	318	100	2025-09-03 11:37:00	2025-09-03 13:52:00
522	1040	377	101	2025-09-10 19:52:00	\N
523	1040	348	101	2025-09-15 09:01:00	2025-09-15 10:27:00
524	1040	368	101	2025-09-18 13:10:00	2025-09-18 16:11:00
525	1040	378	100	2025-10-12 15:02:00	\N
526	1040	363	100	2025-10-18 18:12:00	2025-10-18 19:57:00
527	1040	303	101	2025-11-02 10:01:00	2025-11-02 12:24:00
528	1040	311	100	2025-11-23 11:47:00	2025-11-23 14:05:00
529	1040	344	101	2025-11-25 16:05:00	2025-11-25 18:55:00
530	1040	304	101	2025-11-25 16:05:00	2025-11-25 18:55:00
531	1040	317	101	2025-12-15 10:05:00	\N
532	1040	377	100	2025-12-16 11:06:20	2025-12-16 11:06:32
\.


--
-- Data for Name: watchlist; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.watchlist (user_id, film_id, added_at) FROM stdin;
1000	320	2025-08-15 10:30:00
1000	335	2025-09-01 14:20:00
1001	340	2025-08-20 09:15:00
1001	365	2025-09-10 16:30:00
1002	315	2025-08-25 11:45:00
1002	350	2025-09-15 13:00:00
1003	330	2025-09-01 08:30:00
1003	345	2025-09-20 15:45:00
1004	325	2025-09-05 10:00:00
1004	355	2025-09-25 17:20:00
1005	360	2025-09-10 12:15:00
1005	370	2025-10-01 09:30:00
1006	305	2025-09-15 14:45:00
1006	375	2025-10-05 11:00:00
1007	310	2025-09-20 16:00:00
1007	366	2025-10-10 13:45:00
1009	340	2025-09-25 10:30:00
1009	350	2025-10-15 15:00:00
1010	345	2025-10-01 12:00:00
1010	355	2025-10-20 09:15:00
1011	360	2025-10-05 14:30:00
1011	370	2025-10-25 16:45:00
1014	315	2025-10-10 11:20:00
1014	365	2025-10-30 13:30:00
1015	300	2025-08-20 09:00:00
1015	303	2025-09-05 14:15:00
1015	310	2025-09-20 16:30:00
1016	301	2025-08-25 10:30:00
1016	311	2025-09-10 12:45:00
1017	302	2025-09-01 11:00:00
1017	312	2025-09-15 15:20:00
1018	304	2025-09-05 13:30:00
1018	313	2025-09-20 17:00:00
1019	305	2025-09-10 09:45:00
1019	325	2025-09-25 14:30:00
1020	306	2025-09-15 11:15:00
1020	326	2025-10-01 16:00:00
1021	307	2025-09-20 13:00:00
1021	330	2025-10-05 10:30:00
1022	308	2025-09-25 15:30:00
1022	335	2025-10-10 12:45:00
1023	309	2025-10-01 10:00:00
1023	340	2025-10-15 14:15:00
1024	314	2025-10-05 12:30:00
1024	345	2025-10-20 16:30:00
1025	315	2025-10-10 09:15:00
1025	350	2025-10-25 11:45:00
1026	316	2025-10-15 14:00:00
1026	355	2025-10-30 13:00:00
1027	317	2025-10-20 10:45:00
1027	360	2025-11-01 15:30:00
1028	318	2025-10-25 12:00:00
1028	365	2025-11-05 09:45:00
1029	319	2025-11-01 13:30:00
1029	370	2025-11-10 14:00:00
1030	321	2025-11-05 11:00:00
1030	375	2025-11-15 16:15:00
1031	322	2025-11-10 09:30:00
1031	341	2025-11-20 12:30:00
1032	323	2025-11-15 14:45:00
1032	346	2025-11-25 10:00:00
1033	324	2025-11-20 10:15:00
1033	351	2025-11-28 15:45:00
1034	327	2025-11-25 12:45:00
1034	356	2025-11-30 11:30:00
1035	328	2025-11-28 09:00:00
1035	361	2025-12-01 14:20:00
1036	329	2025-11-30 16:00:00
1036	366	2025-12-02 10:45:00
1037	331	2025-12-01 11:30:00
1037	371	2025-12-03 13:15:00
1040	306	2025-12-15 10:03:25
1040	323	2025-12-15 11:03:19
\.


--
-- Name: USER_user_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public."USER_user_id_seq"', 1040, true);


--
-- Name: department_department_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.department_department_id_seq', 75, true);


--
-- Name: device_device_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.device_device_id_seq', 101, true);


--
-- Name: film_film_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.film_film_id_seq', 378, true);


--
-- Name: film_restriction_restriction_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.film_restriction_restriction_id_seq', 99, true);


--
-- Name: genre_genre_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.genre_genre_id_seq', 112, true);


--
-- Name: review_review_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.review_review_id_seq', 416, true);


--
-- Name: staff_staff_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.staff_staff_id_seq', 101, true);


--
-- Name: subscription_subscription_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.subscription_subscription_id_seq', 70, true);


--
-- Name: viewing_viewing_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.viewing_viewing_id_seq', 532, true);


--
-- Name: USER USER_email_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."USER"
    ADD CONSTRAINT "USER_email_key" UNIQUE (email);


--
-- Name: USER USER_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."USER"
    ADD CONSTRAINT "USER_pkey" PRIMARY KEY (user_id);


--
-- Name: country country_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.country
    ADD CONSTRAINT country_pkey PRIMARY KEY (country_code);


--
-- Name: department department_name_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.department
    ADD CONSTRAINT department_name_key UNIQUE (name);


--
-- Name: department department_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.department
    ADD CONSTRAINT department_pkey PRIMARY KEY (department_id);


--
-- Name: device device_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.device
    ADD CONSTRAINT device_pkey PRIMARY KEY (device_id);


--
-- Name: film_genre film_genre_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.film_genre
    ADD CONSTRAINT film_genre_pkey PRIMARY KEY (film_id, genre_id);


--
-- Name: film film_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.film
    ADD CONSTRAINT film_pkey PRIMARY KEY (film_id);


--
-- Name: film_restriction film_restriction_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.film_restriction
    ADD CONSTRAINT film_restriction_pkey PRIMARY KEY (restriction_id);


--
-- Name: genre genre_name_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.genre
    ADD CONSTRAINT genre_name_key UNIQUE (name);


--
-- Name: genre genre_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.genre
    ADD CONSTRAINT genre_pkey PRIMARY KEY (genre_id);


--
-- Name: review review_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.review
    ADD CONSTRAINT review_pkey PRIMARY KEY (review_id);


--
-- Name: staff staff_email_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.staff
    ADD CONSTRAINT staff_email_key UNIQUE (email);


--
-- Name: staff staff_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.staff
    ADD CONSTRAINT staff_pkey PRIMARY KEY (staff_id);


--
-- Name: subscription subscription_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.subscription
    ADD CONSTRAINT subscription_pkey PRIMARY KEY (subscription_id);


--
-- Name: viewing viewing_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.viewing
    ADD CONSTRAINT viewing_pkey PRIMARY KEY (viewing_id);


--
-- Name: watchlist watchlist_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.watchlist
    ADD CONSTRAINT watchlist_pkey PRIMARY KEY (user_id, film_id);


--
-- Name: idx_film_genre_genre_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_film_genre_genre_id ON public.film_genre USING btree (genre_id, film_id);


--
-- Name: idx_film_release_year; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_film_release_year ON public.film USING btree (release_year);


--
-- Name: idx_film_title; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_film_title ON public.film USING btree (title);


--
-- Name: idx_film_tmdb_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_film_tmdb_id ON public.film USING btree (tmdb_id) WHERE (tmdb_id IS NOT NULL);


--
-- Name: idx_restriction_age; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_restriction_age ON public.film_restriction USING btree (restriction_type, min_age) WHERE ((restriction_type)::text = 'AGE'::text);


--
-- Name: idx_restriction_country; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_restriction_country ON public.film_restriction USING btree (restriction_type, country_code) WHERE ((restriction_type)::text = 'COUNTRY'::text);


--
-- Name: idx_review_film_rating; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_review_film_rating ON public.review USING btree (film_id, rating);


--
-- Name: idx_user_country_code; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_user_country_code ON public."USER" USING btree (country_code);


--
-- Name: idx_user_dob; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_user_dob ON public."USER" USING btree (dob);


--
-- Name: USER USER_country_code_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."USER"
    ADD CONSTRAINT "USER_country_code_fkey" FOREIGN KEY (country_code) REFERENCES public.country(country_code) ON UPDATE CASCADE;


--
-- Name: device device_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.device
    ADD CONSTRAINT device_user_id_fkey FOREIGN KEY (user_id) REFERENCES public."USER"(user_id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: film_genre film_genre_film_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.film_genre
    ADD CONSTRAINT film_genre_film_id_fkey FOREIGN KEY (film_id) REFERENCES public.film(film_id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: film_genre film_genre_genre_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.film_genre
    ADD CONSTRAINT film_genre_genre_id_fkey FOREIGN KEY (genre_id) REFERENCES public.genre(genre_id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: film_restriction film_restriction_country_code_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.film_restriction
    ADD CONSTRAINT film_restriction_country_code_fkey FOREIGN KEY (country_code) REFERENCES public.country(country_code) ON UPDATE CASCADE;


--
-- Name: film_restriction film_restriction_film_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.film_restriction
    ADD CONSTRAINT film_restriction_film_id_fkey FOREIGN KEY (film_id) REFERENCES public.film(film_id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: review review_film_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.review
    ADD CONSTRAINT review_film_id_fkey FOREIGN KEY (film_id) REFERENCES public.film(film_id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: review review_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.review
    ADD CONSTRAINT review_user_id_fkey FOREIGN KEY (user_id) REFERENCES public."USER"(user_id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: staff staff_department_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.staff
    ADD CONSTRAINT staff_department_id_fkey FOREIGN KEY (department_id) REFERENCES public.department(department_id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: subscription subscription_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.subscription
    ADD CONSTRAINT subscription_user_id_fkey FOREIGN KEY (user_id) REFERENCES public."USER"(user_id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: viewing viewing_device_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.viewing
    ADD CONSTRAINT viewing_device_id_fkey FOREIGN KEY (device_id) REFERENCES public.device(device_id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: viewing viewing_film_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.viewing
    ADD CONSTRAINT viewing_film_id_fkey FOREIGN KEY (film_id) REFERENCES public.film(film_id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: viewing viewing_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.viewing
    ADD CONSTRAINT viewing_user_id_fkey FOREIGN KEY (user_id) REFERENCES public."USER"(user_id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: watchlist watchlist_film_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.watchlist
    ADD CONSTRAINT watchlist_film_id_fkey FOREIGN KEY (film_id) REFERENCES public.film(film_id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: watchlist watchlist_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.watchlist
    ADD CONSTRAINT watchlist_user_id_fkey FOREIGN KEY (user_id) REFERENCES public."USER"(user_id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: DATABASE mubi; Type: ACL; Schema: -; Owner: postgres
--

GRANT CONNECT ON DATABASE mubi TO hr;
GRANT CONNECT ON DATABASE mubi TO content;
GRANT CONNECT ON DATABASE mubi TO analytics;
GRANT CONNECT ON DATABASE mubi TO customer_service;
GRANT CONNECT ON DATABASE mubi TO marketing;
GRANT CONNECT ON DATABASE mubi TO finance;


--
-- Name: SCHEMA public; Type: ACL; Schema: -; Owner: pg_database_owner
--

GRANT USAGE ON SCHEMA public TO hr;
GRANT USAGE ON SCHEMA public TO content;
GRANT USAGE ON SCHEMA public TO analytics;
GRANT USAGE ON SCHEMA public TO customer_service;
GRANT USAGE ON SCHEMA public TO marketing;
GRANT USAGE ON SCHEMA public TO finance;


--
-- Name: TABLE country; Type: ACL; Schema: public; Owner: postgres
--

GRANT SELECT ON TABLE public.country TO marketing;
GRANT SELECT ON TABLE public.country TO analytics;
GRANT SELECT ON TABLE public.country TO content;


--
-- Name: TABLE department; Type: ACL; Schema: public; Owner: postgres
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.department TO hr;


--
-- Name: TABLE film; Type: ACL; Schema: public; Owner: postgres
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.film TO content;


--
-- Name: TABLE film_genre; Type: ACL; Schema: public; Owner: postgres
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.film_genre TO content;


--
-- Name: TABLE film_restriction; Type: ACL; Schema: public; Owner: postgres
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.film_restriction TO content;


--
-- Name: TABLE genre; Type: ACL; Schema: public; Owner: postgres
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.genre TO content;


--
-- Name: TABLE review; Type: ACL; Schema: public; Owner: postgres
--

GRANT SELECT ON TABLE public.review TO analytics;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.review TO customer_service;
GRANT SELECT ON TABLE public.review TO marketing;
GRANT SELECT,DELETE ON TABLE public.review TO content;


--
-- Name: TABLE staff; Type: ACL; Schema: public; Owner: postgres
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.staff TO hr;


--
-- Name: TABLE subscription; Type: ACL; Schema: public; Owner: postgres
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.subscription TO finance;


--
-- Name: TABLE viewing; Type: ACL; Schema: public; Owner: postgres
--

GRANT SELECT ON TABLE public.viewing TO analytics;


--
-- Name: TABLE vw_film_info; Type: ACL; Schema: public; Owner: postgres
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.vw_film_info TO content;
GRANT SELECT ON TABLE public.vw_film_info TO marketing;


--
-- Name: TABLE vw_user_film_stat; Type: ACL; Schema: public; Owner: postgres
--

GRANT SELECT ON TABLE public.vw_user_film_stat TO analytics;
GRANT SELECT ON TABLE public.vw_user_film_stat TO marketing;
GRANT SELECT ON TABLE public.vw_user_film_stat TO content;


--
-- Name: TABLE vw_users_public; Type: ACL; Schema: public; Owner: postgres
--

GRANT SELECT ON TABLE public.vw_users_public TO hr;
GRANT SELECT ON TABLE public.vw_users_public TO finance;
GRANT SELECT ON TABLE public.vw_users_public TO content;
GRANT SELECT ON TABLE public.vw_users_public TO analytics;
GRANT SELECT ON TABLE public.vw_users_public TO marketing;
GRANT SELECT ON TABLE public.vw_users_public TO customer_service;


--
-- Name: TABLE watchlist; Type: ACL; Schema: public; Owner: postgres
--

GRANT SELECT ON TABLE public.watchlist TO analytics;


--
-- PostgreSQL database dump complete
--

\unrestrict jlRdTyRJ68ikIhqTsf6lXkMzEdbqH31rjIemFAk1IS8it7mFBJGHtzup26Cm7Zc


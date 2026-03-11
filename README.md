# Movie Streaming Service

A full-stack web application simulating a premium movie streaming service. It features a rich user interface, customizable watchlists, user profiles, content restrictions, and staff dashboards for managing the catalog.

## Tech Stack

*   **Frontend:** React (via Vite) + Tailwind CSS
*   **Backend:** Node.js + Express
*   **Database:** PostgreSQL (Running via Docker)
*   **External APIs:** TMDB API (The Movie Database) for rich metadata and posters.

---

## 🌟 Key Features

### User Experience (Frontend)
*   **Dynamic Homepage:** Features specialized sections like "Continue Watching," "Trending This Week," "Recently Added," and "Top Rated."
*   **TMDB Integration:** Film posters, backdrops, and some metadata are dynamically fetched and displayed using the TMDB API.
*   **Film Details & Player:** Detailed views for each film, including an integrated video player interface.
*   **Watchlists & Viewing History:** Users can curate their own watchlists and track their viewing history.
*   **Content Restrictions:** Built-in age and country restrictions. Restricted content is visually marked and prevents unauthorized access.
*   **Full Authentication:** Login, Signup, and secure protected routes using JWT.

### Administrative & Staff Features (Backend)
*   **Staff Dashboard:** Dedicated interface for staff to manage the movie catalog.
*   **Content Management:** API routes to add, edit, or remove films and genres.
*   **Analytics:** Backend controllers handle viewing statistics and user engagement metrics.

---

## 🗄️ Database Architecture

The project uses a highly structured PostgreSQL database designed for a streaming platform.

### Core Tables
*   `USER`: Stores user accounts, preferences, statuses, and demographics.
*   `film` & `genre`: The core catalog. Films can have custom TMDB overrides for posters and backdrops.
*   `film_restriction`: Manages complex licensing limits based on user age or country code.
*   `subscription`: Handles user subscriptions, billing periods, and pricing.
*   `viewing` & `review`: Tracks user engagement, watch times, and ratings.
*   `staff` & `department`: Employee administration structure.

### Advanced Database Objects
This project leverages PostgreSQL's advanced features to keep business logic close to the data:

#### Views
*   `vw_film_info`: Aggregates film data, including concatenated genres, total watch count, and average ratings.
*   `vw_film_country_status`: Calculates in real-time if a film is allowed in a specific country based on active restrictions.
*   `vw_user_film_stat`: A comprehensive view linking users, the films they've watched, completion times, and their reviews.
*   `vw_users_public`: A secure view exposing only safe user data (excluding passwords).

#### Functions
*   `get_monthly_revenue(month, year)`: Calculates revenue dynamically based on active subscriptions during a specific period.
*   `get_current_month_revenue()`: Wrapper for current month calculations.
*   `get_subscription_days_remaining(user_id)`: Returns days left on an active subscription.
*   `is_subscription_active(user_id)`: Boolean check for valid subscriptions.
*   `get_user_age(user_id)`: Calculates a user's exact age based on their Date of Birth (`dob`).

#### Procedures
*   `renew_subscription(user_id)`: Handles the logic to extend a subscription by a month or year.
*   `cancel_subscription(user_id)`: Updates subscription status safely.
*   `expire_old_subscriptions()`: A maintenance procedure designed to move active subscriptions past their end date to a "payment_due" status.

---

## 🚀 Getting Started

Follow these instructions to get a copy of the project up and running on your local machine.
### Prerequisites

*   [Node.js](https://nodejs.org/) (v16+ recommended)
*   [Docker](https://www.docker.com/)
*   A **TMDB API Key** (Get one at [themoviedb.org](https://www.themoviedb.org/))

### 1. Database Setup (PostgreSQL via Docker)

SQL dump files are provided to initialize the database structure, roles, and initial data.

1.  Start your PostgreSQL Docker container.
2.  Initialize the global settings (roles/users). Connect as the `postgres` superuser:
    ```bash
    docker exec -i <container_name> psql -U postgres -f - < database/globals.sql
    ```
3.  Initialize the main database schema and data:
    ```bash
    docker exec -i <container_name> psql -U postgres -f - < database/enterprise_backup.sql
    ```

### 2. Backend Setup

1.  Navigate to the backend directory:
    ```bash
    cd new_web/backend
    ```
2.  Install dependencies:
    ```bash
    npm install
    ```
3.  Create a `.env` file in the `backend` directory. You will need to configure your database connection and any JWT secrets:
    ```env
    DATABASE_URL=<DB URL HERE>
    SESSION_SECRET=<SESSION SECRET HERE>
    JWT_SECRET=<JWT SECRET HERE>
    TMDB_API_KEY=<TMDB API KEY HERE>
    PORT=<PORT HERE>
    NODE_ENV=development
    ```
4.  Start the development server:
    ```bash
    npm run dev
    ```

### 3. Frontend Setup

1.  Open a new terminal and navigate to the frontend directory:
    ```bash
    cd new_web/frontend
    ```
2.  Install dependencies:
    ```bash
    npm install
    ```
3.  Start the Vite development server:
    ```bash
    npm run dev
    ```

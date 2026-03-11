import React from 'react';
import { Link } from 'react-router-dom';

const FilmCard = ({ film, restricted = false }) => {
  const posterUrl = film.poster_url || 'https://via.placeholder.com/500x750?text=No+Poster';

  return (
    <Link
      to={`/film/${film.film_id}`}
      className={`group relative block rounded-lg overflow-hidden shadow-lg transition-transform hover:scale-105 ${
        restricted ? 'opacity-50 cursor-not-allowed' : ''
      }`}
      onClick={(e) => restricted && e.preventDefault()}
    >
      <div className="aspect-[2/3] relative">
        <img
          src={posterUrl}
          alt={film.title}
          className="w-full h-full object-cover"
        />
        
        {/* Overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity">
          <div className="absolute bottom-0 left-0 right-0 p-4">
            <h3 className="text-white font-bold text-lg mb-1">{film.title}</h3>
            <p className="text-gray-300 text-sm">
              {film.release_year} • {film.genres}
            </p>
            <div className="flex items-center mt-2">
              <span className="text-yellow-400">★</span>
              <span className="text-white ml-1">{film.avg_rating}</span>
              <span className="text-gray-400 ml-2 text-sm">
                ({film.review_count} reviews)
              </span>
            </div>
          </div>
        </div>

        {/* Age Rating Badge */}
        {film.age_rating && (
          <div className="absolute top-2 left-2 bg-black/70 text-white px-2 py-1 rounded text-xs font-bold">
            {film.age_rating}
          </div>
        )}

        {/* Restriction Badge */}
        {restricted && (
          <div className="absolute top-2 right-2 bg-red-600 text-white px-3 py-1 rounded-full text-xs font-bold">
            {film.restriction_reason === 'COUNTRY' ? 'Country Restricted' : 'Age Restricted'}
          </div>
        )}

        {/* Restriction Overlay on Hover */}
        {restricted && (
          <div className="absolute inset-0 bg-black/80 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
            <div className="text-center p-4">
              <div className="text-red-400 text-2xl mb-2">🚫</div>
              <div className="text-white font-bold mb-1">
                {film.restriction_reason === 'COUNTRY' ? 'Country Restricted' : 'Age Restricted'}
              </div>
              <div className="text-gray-300 text-sm">
                {film.restriction_details}
              </div>
            </div>
          </div>
        )}
      </div>
    </Link>
  );
};

export default FilmCard;

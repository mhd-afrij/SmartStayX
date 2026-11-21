import React from 'react';
import Button from './Button';
import StatusBadge from './StatusBadge';

// RoomCard — compact inventory card used by guest and owner room lists.
export const RoomCard = ({ room = {}, onSelect, actionLabel = 'View room', className = '' }) => (
  <article className={`luxury-card flex flex-col overflow-hidden ${className}`}>
    {room.image && (
      <img src={room.image} alt={room.roomType || 'Room'} className="h-48 w-full object-cover" loading="lazy" />
    )}
    <div className="flex flex-1 flex-col gap-3 p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-playfair text-xl text-adaptive">{room.roomType || 'Room'}</h3>
          {room.hotel?.name && <p className="text-xs text-adaptive/60">{room.hotel.name}</p>}
        </div>
        {room.status && <StatusBadge status={room.status} size="xs" />}
      </div>

      {room.amenities?.length > 0 && (
        <ul className="flex flex-wrap gap-2 text-xs text-adaptive/70">
          {room.amenities.map((amenity) => (
            <li key={amenity} className="rounded-full border border-line px-2.5 py-1">{amenity}</li>
          ))}
        </ul>
      )}

      <div className="mt-auto flex items-end justify-between gap-3 pt-2">
        <p className="font-space text-lg font-bold text-gold">
          {room.price != null ? `$${room.price}` : 'Price on request'}
        </p>
        <Button size="sm" onClick={() => onSelect?.(room)}>{actionLabel}</Button>
      </div>
    </div>
  </article>
);

export default RoomCard;

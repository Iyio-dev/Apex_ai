import React from 'react';
import { Link } from 'react-router-dom';

export function mentionsProfile(message) {
  return typeof message === 'string' && /\bacademic profile\b/i.test(message);
}

export function ProfileMessage({ message, onFollow }) {
  if (!mentionsProfile(message)) return message;
  return <>{message}{' '}
    <Link className="underline font-bold" to="/profile" onClick={onFollow}>Open academic profile</Link>
  </>;
}

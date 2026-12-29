import React from 'react';
import { licenseOf } from '../library/licenses';

// The name of a license, with a link to what it allows.
const License: React.FC<{ name: string }> = ({ name }) => {
  const url = licenseOf(name)?.url;
  return url ? (
    <a href={url} rel="license" className="underline">
      {name}
    </a>
  ) : (
    <>{name}</>
  );
};

export default License;

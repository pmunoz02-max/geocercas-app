// Keep only identity-scoped uncertain operations and archives, never credentials.
export function clearLogoutStorage(storage){const remove=[];for(let i=0;i<storage.length;i++){const key=storage.key(i);if(key&&!key.startsWith('geofield.forms.pending:')&&!key.startsWith('geofield.forms.archive:'))remove.push(key);}for(const key of remove)storage.removeItem(key);}

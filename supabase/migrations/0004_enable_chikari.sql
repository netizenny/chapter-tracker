-- chikari.moe adapter exists (src/lib/adapters/chikari.ts); switch the site on.
update sites set enabled = true where id = 'chikari';

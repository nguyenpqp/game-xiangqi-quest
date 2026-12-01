import { installMemoryStorage } from '@zp/nibble/library/testing';

// Node has no usable `localStorage` without `--localstorage-file`: "Test game logic in Node" in node_modules/nibi/docs/authoring.md.
installMemoryStorage();

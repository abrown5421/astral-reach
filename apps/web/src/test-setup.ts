// Shared settings for the web tests (AR-0399).
import { configure } from '@testing-library/react';

// `findBy…` and `waitFor` give up after 1 second by default. Under a full parallel run on a busy
// machine, a screen with a large drawing (the sign-in backdrop) can take longer than that to
// appear, which failed tests at random. Waiting up to 5 seconds costs nothing when the element is
// there sooner.
configure({ asyncUtilTimeout: 5000 });

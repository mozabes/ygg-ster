import type { ReactNode } from 'react';
import { Container, Stack } from '@mozabes/ygg-ui';
import styles from './Screen.module.css';

/** A phone-width column. `centered` puts short screens in the middle of the window. */
export function Screen({ centered = false, children }: { centered?: boolean; children: ReactNode }) {
  return (
    <Container as="main" size="xSmall" className={styles.screen}>
      <Stack grow gap="xLarge" justify={centered ? 'center' : 'start'} className={styles.column}>
        {children}
      </Stack>
    </Container>
  );
}

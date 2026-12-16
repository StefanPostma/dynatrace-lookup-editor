import React, { useEffect } from 'react';
import { Route, Routes, Link as RouterLink } from 'react-router-dom';
import { Flex, PageLayout } from '@dynatrace/strato-components/layouts';
import { MessageContainer } from '@dynatrace/strato-components/content';
import { showToast, ToastContainer } from '@dynatrace/strato-components/notifications';
import { Link } from '@dynatrace/strato-components/typography';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { runCleanupOnce } from './data/cleanup';
import { Deleted } from './pages/Deleted';
import { EditorRoute } from './pages/Editor';
import { Overview } from './pages/Overview';
import { VersionsRoute } from './pages/Versions';

const NotFound = () => (
  <Flex flexDirection="column" padding={16} gap={16}>
    <MessageContainer variant="neutral">
      <MessageContainer.Title>Page not found</MessageContainer.Title>
    </MessageContainer>
    <Link as={RouterLink} to="/">
      Back to lookups
    </Link>
  </Flex>
);

export const App = () => {
  useEffect(() => {
    runCleanupOnce((message) =>
      showToast({ type: 'critical', title: 'Cleaning up old backups failed', message, lifespan: 'infinite' }),
    );
  }, []);

  return (
    <PageLayout>
      <PageLayout.Header>
        <Header />
      </PageLayout.Header>
      <PageLayout.Content>
        <Flex flexDirection="column" gap={0} style={{ minHeight: '100%' }}>
          <Flex flexDirection="column" gap={0} flexGrow={1}>
            <Routes>
              <Route path="/" element={<Overview />} />
              <Route path="/edit/*" element={<EditorRoute />} />
              <Route path="/versions/*" element={<VersionsRoute />} />
              <Route path="/deleted" element={<Deleted />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Flex>
          <Footer />
        </Flex>
        <ToastContainer />
      </PageLayout.Content>
    </PageLayout>
  );
};

import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Layout } from '../Layout';

vi.mock('@mui/material/useScrollTrigger', () => ({
    default: () => false,
}));

vi.mock('../components/RecordingsList', () => ({
    RecordingsList: () => <div>Recordings list</div>,
}));

vi.mock('../components/DownloadQueue', () => ({
    DownloadQueue: () => <div>Download queue</div>,
}));

describe('Layout', () => {
    it('renders the title, version, recordings, and download queue', () => {
        render(<Layout />);

        expect(screen.getByText(/zt-dl - Zattoo Downloader/)).toBeInTheDocument();
        expect(screen.getByText(/under-development/)).toBeInTheDocument();
        expect(screen.getByText('Recordings list')).toBeInTheDocument();
        expect(screen.getByText('Download queue')).toBeInTheDocument();
    });
});

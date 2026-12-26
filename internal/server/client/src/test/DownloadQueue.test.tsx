import { act, fireEvent, render, screen } from '@testing-library/react';
import { SnackbarProvider } from 'notistack';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DownloadQueue } from '../components/DownloadQueue';

class MockWebSocket {
    static instances: MockWebSocket[] = [];
    url: string;
    onopen: ((event: Event) => void) | null = null;
    onerror: ((event: Event) => void) | null = null;
    onmessage: ((event: MessageEvent) => void) | null = null;
    onclose: ((event: CloseEvent) => void) | null = null;
    sent: string[] = [];

    constructor(url: string) {
        this.url = url;
        MockWebSocket.instances.push(this);
    }

    send(data: string) {
        this.sent.push(data);
    }

    close() { }
}

describe('DownloadQueue', () => {
    beforeEach(() => {
        MockWebSocket.instances = [];
        vi.stubGlobal('WebSocket', MockWebSocket);
        vi.stubGlobal('close', vi.fn());
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('connects and renders initial state', () => {
        render(
            <SnackbarProvider>
                <DownloadQueue />
            </SnackbarProvider>,
        );
        expect(MockWebSocket.instances).toHaveLength(1);
        expect(screen.getByText('Not downloading anything right now.')).toBeInTheDocument();

        act(() => MockWebSocket.instances[0].onopen?.(new Event('open')));
        expect(screen.getByText(/Successfully connected/)).toBeInTheDocument();
    });

    it('handles queue, download, progress, state, and error events', () => {
        vi.spyOn(console, 'error').mockImplementation(() => { });
        render(
            <SnackbarProvider>
                <DownloadQueue />
            </SnackbarProvider>,
        );
        const ws = MockWebSocket.instances[0];

        act(() => ws.onmessage?.(new MessageEvent('message', {
            data: JSON.stringify({
                queueUpdated: { queue: [{ recordingId: 1, filename: 'movie.mp4' }] },
            })
        })));
        act(() => ws.onmessage?.(new MessageEvent('message', {
            data: JSON.stringify({
                downloadStarted: { filename: 'movie.mp4' },
            })
        })));
        expect(screen.getByText(/Please be patient/)).toBeInTheDocument();

        act(() => ws.onmessage?.(new MessageEvent('message', {
            data: JSON.stringify({
                stateUpdated: { state: 'probing', reason: 'waiting for metadata' },
            })
        })));
        expect(screen.getByText('probing - waiting for metadata')).toBeInTheDocument();

        act(() => ws.onmessage?.(new MessageEvent('message', {
            data: JSON.stringify({
                progressUpdated: { completed: 0.5, elapsed: '1s', remaining: '1s' },
            })
        })));
        expect(screen.getByText('movie.mp4')).toBeInTheDocument();
        expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '50');

        act(() => ws.onmessage?.(new MessageEvent('message', {
            data: JSON.stringify({
                downloadErrored: { filename: 'movie.mp4', reason: 'disk full' },
            })
        })));
        expect(screen.getByText(/failed: disk full/)).toBeInTheDocument();
    });

    it('reports stream selections and unknown events', () => {
        vi.spyOn(console, 'info').mockImplementation(() => { });
        render(
            <SnackbarProvider>
                <DownloadQueue />
            </SnackbarProvider>,
        );
        const ws = MockWebSocket.instances[0];
        act(() => ws.onmessage?.(new MessageEvent('message', {
            data: JSON.stringify({
                correlation: 'abc',
                selectStreams: { streams: [{ index: 1, type: 'video', desc: 'Main' }] },
            })
        })));
        expect(screen.getByText('Select Streams to Download')).toBeInTheDocument();

        fireEvent.click(screen.getByText('Main'));
        act(() => screen.getByRole('button', { name: 'Submit' }).click());
        expect(JSON.parse(ws.sent[0])).toEqual({
            correlation: 'abc',
            streamsSelected: { streams: [{ index: 1 }] },
        });

        act(() => ws.onmessage?.(new MessageEvent('message', { data: '{"future":true}' })));
        expect(console.info).toHaveBeenCalled();
    });

    it('handles websocket errors and unexpected close', () => {
        vi.spyOn(console, 'error').mockImplementation(() => { });
        vi.spyOn(console, 'warn').mockImplementation(() => { });
        render(
            <SnackbarProvider>
                <DownloadQueue />
            </SnackbarProvider>,
        );
        const ws = MockWebSocket.instances[0];
        act(() => ws.onopen?.(new Event('open')));
        act(() => ws.onerror?.(new Event('error')));
        act(() => ws.onclose?.({ code: 1006 } as CloseEvent));

        expect(screen.getByText(/Error from zt-dl event stream/)).toBeInTheDocument();
        expect(screen.getByText(/Disconnected from zt-dl event stream unexpectedly/)).toBeInTheDocument();
    });
});

# Darklight AI Chat Page Design

## Goal

Add a "Darklight Ai" destination to the shared site header and create a dedicated chatbot UI page.

## User experience

- Show "Darklight Ai" in desktop and mobile navigation, with the active state when the page is open.
- Navigate to the page through the app’s existing hash-based React Router setup at `/ai`.
- Present a responsive, UI-only chatbot demo that matches the site’s dark gray and teal visual style.
- Include a sample conversation, prompt suggestions, and a message composer. No AI service or network-backed response behavior is part of this change.

## Implementation shape

- Add `pages/AIChat.tsx` as the page component.
- Register `/ai` in `App.tsx`.
- Add the link in both desktop and mobile navigation in `components/Header.tsx`.
- Keep the page inside the existing shared header/footer layout and use existing dependencies and Tailwind utility styling.

## Acceptance criteria

- "Darklight Ai" is visible in desktop and mobile header navigation.
- Selecting it navigates to `/ai` and shows the chatbot page.
- The page is usable at narrow and wide viewport widths and visually fits the existing site.
- The chat is clearly a UI demo and does not claim to provide live AI responses.

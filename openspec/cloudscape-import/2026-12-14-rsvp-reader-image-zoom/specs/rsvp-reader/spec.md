## ADDED Requirements

### Requirement: Zooming an image while paused
While the reader is stopped at visual content (see "Pausing on visual content"), clicking an image drawn there SHALL open the image zoom viewer over the reader, showing that image with its alt text as the viewer's accessible name, as the editor's Zoom does; the image SHALL show a zoom-in cursor. An image that failed to load SHALL NOT open the viewer. While the viewer is open, keys SHALL NOT reach the reader, and Escape SHALL close only the viewer. Closing the viewer SHALL leave the reader open at the same word, with focus on its Continue button.

#### Scenario: Clicking the image opens the viewer
- **WHEN** the reader is stopped at an image with "Pause on visual content" on and the image is clicked
- **THEN** the image zoom viewer shows the image over the reader

#### Scenario: Keys stay in the viewer
- **WHEN** the image zoom viewer is open over the reader and Right arrow is pressed
- **THEN** the reader stays at the image and the viewer stays open

#### Scenario: Escape closes only the viewer
- **WHEN** the image zoom viewer is open over the reader and Escape is pressed
- **THEN** the viewer closes, the reader stays open at the image, and its Continue button has focus

# Solar Panel Calculator

A professional, mobile-responsive solar panel calculator for generating qualified leads and providing accurate UK solar estimates.

## Features

- **Interactive Roof Drawing**: Simple rectangle and custom shape tools for accurate area calculation
- **Mobile-First Design**: Optimized for all devices with touch-friendly controls
- **UK Solar Calculations**: Accurate estimates for British market including costs, savings, and payback
- **Lead Generation**: Professional quote request system
- **Real-Time Feedback**: Dynamic calculations and progress tracking

## Live Demo

[View Live Calculator](https://your-username.github.io/repository-name)

## Quick Start

1. Enter your property address
2. Draw your roof area using the simple tools
3. Configure your system preferences
4. Get instant solar estimates and request a quote

## Technology Stack

- **Frontend**: HTML5, CSS3, JavaScript (ES6+)
- **Mapping**: Leaflet.js with OpenStreetMap
- **Drawing**: Leaflet.draw plugin
- **Design**: Custom CSS with CSS Grid and Flexbox
- **Responsive**: Mobile-first approach with breakpoint optimization

## Browser Support

- Chrome 70+
- Firefox 65+
- Safari 12+
- Edge 79+
- Mobile browsers (iOS Safari, Chrome Mobile)

## Installation

1. Clone the repository:
```bash
git clone https://github.com/your-username/solar-panel-calculator.git
```

2. Open `index.html` in your browser or serve with a local server:
```bash
# Using Python
python -m http.server 8000

# Using Node.js
npx serve .

# Using PHP
php -S localhost:8000
```

3. Navigate to `http://localhost:8000`

## Configuration

### API Integration

To connect the contact form to your backend:

1. Update the form submission endpoint in `app.js`:
```javascript
// Replace this URL with your backend endpoint
const API_ENDPOINT = 'https://your-api.com/submit-quote';
```

2. Implement your backend to handle the form data structure provided in the JavaScript

### Customization

- **Colors**: Update CSS custom properties in `styles.css`
- **Calculations**: Modify solar calculations in `app.js` CONFIG section
- **Content**: Edit text and labels in `index.html`

## File Structure

```
├── index.html          # Main HTML structure
├── styles.css          # Complete CSS styling and responsive design
├── app.js             # JavaScript functionality and calculations
└── README.md          # This documentation
```

## Lead Generation

The calculator captures:
- Property address and roof area
- System configuration preferences
- Contact information
- Estimated solar potential
- Cost and savings projections

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test across devices and browsers
5. Submit a pull request

## License

MIT License - feel free to use for commercial projects.

## Contact

For questions or support, please open an issue on GitHub.

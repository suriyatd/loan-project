/* Import Reown AppKit from a CDN
   We can do this because index.html now uses <script type="module">
*/
import { createAppKit } from 'https://esm.sh/@reown/appkit';
import { EthersAdapter } from 'https://esm.sh/@reown/appkit-adapter-ethers';
// MODIFIED: Added Sepolia, bsc (Mainnet), and bscTestnet
import { mainnet, arbitrum, sepolia, bsc, bscTestnet } from 'https://esm.sh/@reown/appkit/networks';


document.addEventListener('DOMContentLoaded', () => {
    // Delegated click handler for calc and avail buttons (Original)
    document.addEventListener('click', (e) => {
        if (e.target.classList.contains('calc')) {
            const card = e.target.closest('.scheme');
            const amount = Number(card.querySelector('.amount').value || 0);
            const rate = Number(card.dataset.rate);
            const interest = (amount * rate) / 100;
            const total = amount + interest;
            const monthly = Math.round(total / 12);
            card.querySelector('.result').innerText = `Interest: ${interest} | Total: ${total} | Monthly EMI: ${monthly}`;
        }

        if (e.target.classList.contains('avail')) {
            const card = e.target.closest('.scheme');
            const scheme = card.dataset.scheme;
            const maxAmount = Number(card.dataset.max);
            const requestedAmount = Number(card.querySelector('.amount').value || 0);
            const interestPercent = Number(card.dataset.rate);
            const params = new URLSearchParams({ scheme, maxAmount, requestedAmount, interestPercent });
            window.location = '/loan.html?' + params.toString();
        }
    });

    // ---popup logic ---
    const signupBtnHeader = document.getElementById('signupBtnHeader');
    const loginBtnHeader = document.getElementById('loginBtnHeader');
    const signupPopup = document.getElementById('signupPopup');
    const loginPopup = document.getElementById('loginPopup');

    if (signupBtnHeader) {
        signupBtnHeader.addEventListener('click', (ev) => {
            ev.preventDefault();
            if (signupPopup) signupPopup.style.display = 'flex';
        });
    }

    if (loginBtnHeader) {
        loginBtnHeader.addEventListener('click', (ev) => {
            ev.preventDefault();
            if (loginPopup) loginPopup.style.display = 'flex';
        });
    }

    window.closePopup = function(id) {
        const el = document.getElementById(id);
        if (el) {
            el.style.display = 'none';
        }
    };
    // ---  popup logic ---


    // --- Reown AppKit Logic ---

    // 1. Set your Project ID 
    const projectId = '4c08d4dc0ae4dd90916c9cb28639c719';

    // 2. Set up the metadata 
    const metadata = {
        name: 'Loan Management App',
        description: 'Loan Management with Web3 Wallet',
        //url: window.location.host,
        url: window.location.origin,
        icons: ['https://avatars.githubusercontent.com/u/37784886'],
    };

    // 3. Create and Initialize the AppKit Modal
    const modal = createAppKit({
        projectId,
        metadata,
        networks: [mainnet, arbitrum, sepolia, bsc, bscTestnet],
        adapters: [new EthersAdapter()],
        socials: ['google', 'x', 'github'],
        email: true,
        themeMode: 'light',
    });

    // 4. Get elements from the popup 
    const connectWalletBtn = document.getElementById('connectWalletBtn');
    const walletDisplay = document.getElementById('walletDisplay');
    const walletAddress = document.getElementById('walletAddress');

    // elements for the header network button
    const walletContainer = document.getElementById('wallet-container');
    const headerNetworkButton = document.getElementById('networkButton');
    const networkDropdown = document.getElementById('networkDropdown');
    const switchNetworkBtn = document.getElementById('switchNetworkBtn');

    // 5. Click listener for popup button
    if (connectWalletBtn) {
        connectWalletBtn.addEventListener('click', async(e) => {
            e.preventDefault();
            modal.open(); // This opens the Reown modal
        });
    }

    // NEW: Click listener for the HEADER network button
    if (headerNetworkButton) {
        headerNetworkButton.addEventListener('click', () => {
            // This button is only visible when connected, so it only needs to toggle the dropdown
            networkDropdown.classList.toggle('hidden');
        });
    }

    // Click listener for the "Switch Network" button in the dropdown
    if (switchNetworkBtn) {
        switchNetworkBtn.addEventListener('click', () => {
            // This opens the modal directly to the network selection screen
            modal.open({ view: 'Networks' });
            networkDropdown.classList.add('hidden'); // Hide dropdown after click
        });
    }

    // NEW: Utility function to shorten address
    function shortenAddress(address) {
        if (!address) return "";
        return `${address.substring(0, 6)}...${address.substring(address.length - 4)}`;
    }

    // 6.Add a listener to update ALL UI (Header + Popup)
    modal.subscribeState((state) => {
        if (state.address) {
            // User is connected
            const shortAddr = shortenAddress(state.address);
            const networkName = state.chain ? state.chain.name : "Unknown Network";

            // Update popup UI 
            walletAddress.textContent = shortAddr;
            walletDisplay.style.display = 'block';
            connectWalletBtn.style.display = 'none'; // Hide the connect button

            //  Update header button UI
            headerNetworkButton.textContent = `${networkName} | ${shortAddr}`;
            walletContainer.style.display = 'block'; // <-- SHOW the header button

        } else {
            // User is disconnected
            walletAddress.textContent = '';
            walletDisplay.style.display = 'none';
            connectWalletBtn.style.display = 'block';

            walletContainer.style.display = 'none'; // <-- HIDE the header button
            networkDropdown.classList.add('hidden'); // Hide dropdown
        }
    });
    // --- End of Reown AppKit Logic ---


    // --- Sign Up  ---
    const submitSignup = document.getElementById('submitSignup');
    if (submitSignup) submitSignup.addEventListener('click', async() => {
        const data = {
            username: (document.getElementById('suUsername') || {}).value || '',
            password: (document.getElementById('suPassword') || {}).value || '',
            firstname: (document.getElementById('suFirstName') || {}).value || '',
            lastname: (document.getElementById('suLastName') || {}).value || '',
            email: (document.getElementById('suEmail') || {}).value || ''
        };
        try {
            //sign up
            const res = await fetch('/signup', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.GSON.stringify(data)
            });
            const result = await res.json();
            alert(result.message || 'Response received');
            if (res.ok) closePopup('signupPopup');
        } catch (err) {
            console.error('signup error', err);
            alert('Network/server error during signup');
        }
    });
    // --- End of your UNTOUCHED Sign Up code ---


    // --- This is your UNTOUCHED Login code ---
    const submitLogin = document.getElementById('submitLogin');
    const loginBtns = document.querySelectorAll('.loginBtn');
    const signupBtns = document.querySelectorAll('.signupBtn');
    const userDisplay = document.getElementById('userDisplay');
    const usernameText = document.getElementById('usernameText');
    const logoutBtn = document.getElementById('logoutBtn');

    function updateUIForLoggedInUser(username) {
        loginBtns.forEach(btn => btn.style.display = 'none');
        signupBtns.forEach(btn => btn.style.display = 'none');
        userDisplay.style.display = 'flex'; // Use flex to align with new button
        usernameText.textContent = username;
    }

    // Check if user is already logged in 
    const token = localStorage.getItem('userToken');
    if (token) {
        try {
            const payload = JSON.parse(atob(token.split('.')[1]));
            updateUIForLoggedInUser(payload.username);
        } catch (e) {
            localStorage.removeItem('userToken');
        }
    }

    // Logout handler 
    if (logoutBtn) {
        logoutBtn.addEventListener('click', (e) => {
            e.preventDefault();
            localStorage.removeItem('userToken');
            loginBtns.forEach(btn => btn.style.display = 'inline-block');
            signupBtns.forEach(btn => btn.style.display = 'inline-block');
            userDisplay.style.display = 'none';
        });
    }

    if (submitLogin) submitLogin.addEventListener('click', async() => {
        const data = {
            username: (document.getElementById('liUsername') || {}).value || '',
            email: (document.getElementById('liEmail') || {}).value || '',
            password: (document.getElementById('liPassword') || {}).value || ''
        };

        if (!data.username || !data.email || !data.password) {
            alert('Please fill in all fields');
            return;
        }

        try {
            //login
            const res = await fetch('/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data)
            });
            const result = await res.json();
            if (res.ok) {
                alert('Login successful!');
                closePopup('loginPopup');
                // Store token if returned
                if (result.token) {
                    localStorage.setItem('userToken', result.token);
                    const payload = JSON.parse(atob(result.token.split('.')[1]));
                    updateUIForLoggedInUser(payload.username);
                }
            } else {
                alert(result.message || 'Login failed');
            }
        } catch (err) {
            console.error('login error', err);
            alert('Network/server error during login');
        }
    });
});